import { createHash, randomUUID } from 'node:crypto'
import { expectedChecksums } from './archive-integrity.mts'
import type { DatabaseSync } from 'node:sqlite'
import { HttpError } from './assets.mts'

export const PART_BYTES = 8 * 1024 * 1024
export const RELAY_PART_BYTES = 1024 * 1024
const MAX_PARTS = 10_000
const TTL = 7 * 24 * 60 * 60 * 1000

export function upgradeCatalog(db: DatabaseSync) {
  const revision = Number(db.prepare('pragma user_version').get()?.user_version)
  if (revision === 4) return
  if (revision > 4) throw new Error('Unsupported native bucket catalog version.')
  db.exec('pragma journal_mode=wal; begin immediate')
  try {
    if (db.prepare('pragma user_version').get()?.user_version === 0) db.exec(`
      alter table object add column multipart text;
      alter table object add column total integer;
      create table upload(
        id text primary key, bucket text not null references bucket(name) on delete cascade,
        key text not null, size integer not null, part_size integer not null, expires integer not null, etag text, create_only integer not null
      );
      create index upload_expiry on upload(expires) where etag is null;
      create index upload_bucket on upload(bucket);
      create table part(upload text not null references upload(id) on delete cascade,
        number integer not null, hash text not null, bytes blob not null, primary key(upload,number)) without rowid;
      create trigger remove_chunks after delete on object when old.multipart is not null begin
        delete from upload where id=old.multipart;
      end;
      create trigger replace_chunks after update of multipart on object when old.multipart is not null and old.multipart is not new.multipart begin
        delete from upload where id=old.multipart;
      end;
      pragma user_version=1;
    `)
    if (db.prepare('pragma user_version').get()?.user_version === 1) db.exec(`
      alter table upload add column sha256 text;
      alter table bucket add column archive integer not null default 0;
      alter table object add column version text;
      create table object_history(
        bucket text not null, key text not null, version text not null, bytes blob not null,
        etag text not null, multipart text, total integer, primary key(bucket,key,version)
      ) without rowid;
      create view object_versions as
        select bucket,key,version,bytes,etag,multipart,total from object where version is not null
        union all select bucket,key,version,bytes,etag,multipart,total from object_history;
      create trigger archive_insert before insert on object
        when (select archive from bucket where name=new.bucket)=1 and new.version is null begin
        select raise(abort,'Archive writes require a version ID');
      end;
      create trigger preserve_version before update on object when old.version is not null begin
        select case when new.version is null or new.version=old.version then raise(abort,'Archive version is immutable') end;
        insert into object_history values(old.bucket,old.key,old.version,old.bytes,old.etag,old.multipart,old.total);
      end;
      create trigger archive_delete before delete on object when old.version is not null begin
        select raise(abort,'Archived objects cannot be deleted');
      end;
      drop trigger replace_chunks;
      create trigger replace_chunks after update of multipart on object
        when old.version is null and old.multipart is not null and old.multipart is not new.multipart begin
        delete from upload where id=old.multipart;
      end;
      pragma user_version=2;
    `)
    if (db.prepare('pragma user_version').get()?.user_version === 2) db.exec(`
      alter table upload add column md5 text;
      create table archive_replica (
        bucket text not null, key text not null, version text not null, destination text not null,
        remote_version text not null, sha256 text not null, verified_at integer not null,
        primary key(bucket,key,version,destination)
      ) without rowid;
      pragma user_version=3;
    `)
    if (db.prepare('pragma user_version').get()?.user_version === 3) {
      db.exec(`
        alter table bucket add column retention_days integer;
        create table object_protection(bucket text not null,key text not null,version text not null,retain_until integer not null,held integer not null default 0, primary key(bucket,key,version)) without rowid;
        create table protection_event(bucket text,key text,version text,actor text,operation text,retain_until integer,held integer,at integer);
        drop trigger archive_delete;
        create trigger remove_historical_chunks after delete on object_history when old.multipart is not null begin
          delete from upload where id=old.multipart;
        end;
      `)
      for (const table of ['object','object_history']) db.exec(`
        create trigger guard_delete_${table} before delete on ${table} when old.version is not null and not exists (
          select 1 from object_protection where bucket=old.bucket and key=old.key and version=old.version
          and held=0 and retain_until<=unixepoch('subsec')*1000
        ) begin select raise(abort,'Archived version is protected'); end;
      `)
      for (const op of ['insert','update']) db.exec(`
        create trigger initialize_protection_${op} after ${op} on object when new.version is not null begin
          insert into object_protection(bucket,key,version,retain_until)
            select new.bucket,new.key,new.version,cast(unixepoch('subsec')*1000 as integer)+retention_days*86400000
            from bucket where name=new.bucket and retention_days is not null;
        end;
      `)
      db.exec('pragma user_version=4')
    }
    db.exec('commit')
  } catch (error) { db.exec('rollback'); throw error }
}

export function archiveHeaders(db: DatabaseSync, bucket: string, key: string, version: string) {
  const target = process.env.MEDIAEX_ARCHIVE_REPLICA_URL
  const receipt = target && db.prepare('select remote_version from archive_replica where bucket=? and key=? and version=? and destination=?').get(bucket,key,version,target)
  const recovery: Record<string,string> = receipt ? {'mediaex-replica-version':String(receipt.remote_version)} : {}
  return { ...recovery, 'mediaex-version':version, 'x-mediaex-version-id':version, 'mediaex-durability':receipt ? 'replicated' : 'pending' }
}

export async function multipart(db: DatabaseSync, req: Request, bucket: string, key: string | null, params: URLSearchParams,
  data: Buffer | null, checkQuota: (delta: number) => Promise<void>, archive = false) {
  const method = req.method
  const id = params.get('uploadId')
  const json = (body: unknown, status = 200, headers: Record<string,string> = {}) => Response.json(body,{status, headers:{'Cache-Control':'no-store', ...headers}})
  const now = Date.now()
  if (!id && method === 'POST' && key) {
    if (req.headers.has('content-md5') || req.headers.has('x-amz-checksum-sha256')) throw new HttpError(400,'Send whole-object checksums on multipart completion.')
    const size = Number(params.get('size'))
    const partSize = Number(params.get('partSize') ?? RELAY_PART_BYTES)
    if (![RELAY_PART_BYTES,PART_BYTES].includes(partSize)) throw new HttpError(400,'Choose 1 MiB or 8 MiB parts.')
    if (!Number.isSafeInteger(size) || size < 1 || size > partSize * MAX_PARTS) throw new HttpError(400,'Invalid multipart size.')
    const uploadId = randomUUID()
    db.prepare('insert into upload(id,bucket,key,size,part_size,expires,create_only) values (?,?,?,?,?,?,?)')
      .run(uploadId,bucket,key,size,partSize,now+TTL,Number(req.headers.get('if-none-match') === '*'))
    return json({uploadId,partSize,size,expiresAt:now+TTL},201)
  }
  if (!id || key !== null) throw new HttpError(400,'Supply an uploadId for an existing upload.')
  const u = db.prepare('select * from upload where id=? and bucket=?').get(id,bucket)
  if (!u || (!u.etag && Number(u.expires)<=now)) throw new HttpError(404,'Upload does not exist or has expired.')
  const partSize = Number(u.part_size)
  const count = Math.ceil(Number(u.size)/partSize)
  if (method === 'GET') {
    const parts = db.prepare('select number,hash as sha256,length(bytes) as size from part where upload=? order by number').all(id)
    return json({uploadId:id,key:u.key,size:u.size,partSize,expiresAt:u.etag ? null : u.expires,etag:u.etag,parts})
  }
  function completed(etag: string, sha256: string | undefined) {
    const headers: Record<string,string> = archive ? archiveHeaders(db,bucket,String(u!.key),String(id)) : {}
    if (req.headers.has('content-md5')) headers['content-md5'] = req.headers.get('content-md5')!
    if (sha256) headers['x-amz-checksum-sha256'] = Buffer.from(sha256,'hex').toString('base64')
    return json({etag,size:u!.size,sha256,versionId:archive ? id : undefined},headers['mediaex-durability']==='pending' ? 202 : 200,headers)
  }
  if (method === 'POST' && u.etag) {
    const expected = expectedChecksums(req.headers)
    if ((expected.md5 && u.md5 !== expected.md5) || expected.sha256 && (!u.sha256 || Buffer.from(String(u.sha256),'hex').toString('base64') !== expected.sha256)) {
      throw new HttpError(400,'Completion retry could not confirm the supplied checksum.')
    }
    return completed(String(u.etag),u.sha256 ? String(u.sha256) : undefined)
  }
  if (u.etag) throw new HttpError(409,'Upload is already complete.')
  if (method === 'DELETE') {
    db.prepare('delete from upload where id=?').run(id)
    return new Response(null,{status:204})
  }
  if (method === 'PUT' && data) {
    const number = Number(params.get('part'))
    if (!Number.isInteger(number) || number<1 || number>count) throw new HttpError(400,'Invalid part number.')
    const expected = number===count ? Number(u.size)-(count-1)*partSize : partSize
    if (data.length!==expected) throw new HttpError(400,'Part length differs from the declared upload.')
    const hash = createHash('sha256').update(data).digest('hex')
    if (params.has('sha256') && params.get('sha256')!==hash) throw new HttpError(400,'Part checksum mismatch.')
    const existing = db.prepare('select hash from part where upload=? and number=?').get(id,number)
    if (existing && existing.hash!==hash) throw new HttpError(409,'Part already contains different bytes.')
    if (!existing) await checkQuota(data.length)
    db.exec('begin immediate')
    try {
      if (!existing) db.prepare('insert into part values (?,?,?,?)').run(id,number,hash,data)
      db.prepare('update upload set expires=? where id=?').run(now+TTL,id)
      db.exec('commit')
    } catch (error) { db.exec('rollback'); throw error }
    return json({number,sha256:hash,size:data.length})
  }
  if (method !== 'POST') throw new HttpError(405,'Unsupported multipart operation.')
  db.exec('begin immediate')
  try {
    const parts = db.prepare('select hash from part where upload=? order by number').all(id)
    if (parts.length!==count) throw new HttpError(409,'Some upload parts are missing.')
    if (u.create_only && db.prepare('select 1 from object where bucket=? and key=?').get(bucket,u.key)) throw new HttpError(412,'Object already exists.')
    const digest = createHash('sha256')
    for (const part of parts) digest.update(Buffer.from(String(part.hash),'hex'))
    const etag = '"' + digest.digest('hex') + '-' + count + '"'
    let sha256: string | undefined
    let storedMd5: string | null = null
    const expected = expectedChecksums(req.headers)
    if (archive || expected.sha256 || expected.md5) {
      const md5 = expected.md5 ? createHash('md5') : null
      const content = createHash('sha256')
      for (const row of db.prepare('select bytes from part where upload=? order by number').iterate(id)) {
        content.update(row.bytes as Uint8Array)
        md5?.update(row.bytes as Uint8Array)
      }
      sha256 = content.digest('hex')
      storedMd5 = md5?.digest('base64') ?? null
      if ((expected.sha256 && Buffer.from(sha256,'hex').toString('base64') !== expected.sha256) ||
          (expected.md5 && storedMd5 !== expected.md5)) throw new HttpError(400,'Upload checksum mismatch.')
    }
    db.prepare("insert into object(bucket,key,bytes,etag,multipart,total,version) values (?,?,x'',?,?,?,?) on conflict(bucket,key) do update set bytes=excluded.bytes,etag=excluded.etag,multipart=excluded.multipart,total=excluded.total,version=excluded.version")
      .run(bucket,u.key,etag,id,u.size,archive ? id : null)
    db.prepare('update upload set etag=?,sha256=?,md5=? where id=?').run(etag,sha256 ?? null,storedMd5,id)
    db.exec('commit')
    return completed(etag,sha256)
  } catch (error) { db.exec('rollback'); throw error }
}

// Keep the read transaction until the last requested chunk or cancellation.
export function streamParts(db: DatabaseSync, id: string, start: number, end: number) {
  const partSize = Number(db.prepare('select part_size from upload where id=?').get(id)!.part_size)
  const read = db.prepare('select substr(bytes,?,?) as data from part where upload=? and number=?')
  let offset = start
  let closed = false
  function close() { if (!closed) { closed=true; db.close() } }
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      try {
        const within = offset % partSize
        const length = Math.min(end-offset+1,partSize-within,1024*1024)
        const row = read.get(within+1,length,id,Math.floor(offset/partSize)+1)
        if (!(row?.data instanceof Uint8Array) || row.data.byteLength!==length) throw Error('Incomplete object storage.')
        controller.enqueue(row.data)
        offset += length
        if (offset>end) { controller.close(); close() }
      } catch (error) { close(); controller.error(error) }
    },
    cancel: close,
  })
}
