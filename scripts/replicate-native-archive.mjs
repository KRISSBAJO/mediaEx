import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { nativeBuckets, openCatalog } from '../backend/media/native-buckets.mts'

const partSize = 1024 * 1024
const versionPattern = /^[a-f0-9-]{36}$/

// Run with one explicitly enrolled workspace and source bucket. The destination credential
// belongs to a separately provisioned archive. Only the operator can write local receipts.
export async function replicateArchive(workspace, bucket, destination, token, send = fetch) {
  const base = new URL(destination)
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash ||
      !/^\/api\/v1\/buckets\/[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(base.pathname) ||
      base.pathname.endsWith('/'+bucket) || !token || !workspace || !bucket) {
    throw new Error('Supply a distinct HTTPS archive bucket and a private destination credential.')
  }
  const db = openCatalog(workspace)
  if (!db) throw new Error('Workspace catalog unavailable.')
  async function remote(method, resource, params, body, headers = {}) {
    const url = new URL(base)
    url.pathname += '/' + resource
    url.search = new URLSearchParams(params).toString()
    return send(url, {method, body, redirect:'error', signal:AbortSignal.timeout(120000),
      headers:{authorization:'Bearer '+token,...headers}})
  }
  async function checked(response, statuses) {
    if (statuses.includes(response.status)) return response
    await response.body?.cancel()
    throw new Error('Replica request returned HTTP '+response.status)
  }
  async function local(row, method, range) {
    const url = new URL('http://catalog')
    url.search = new URLSearchParams({key:row.key,versionId:row.version}).toString()
    return nativeBuckets(new Request(url,{method,headers:range ? {range} : {}}),workspace,[bucket,'objects'],
      () => { throw new Error('Unexpected catalog write') })
  }
  try {
    if (!db.prepare('select archive from bucket where name=?').get(bucket)?.archive) throw new Error('Source must be an archive.')
    const listing = await checked(await remote('GET','objects',{limit:'1'}),[200])
    if ((await listing.json()).mode !== 'archive') throw new Error('Destination must be a versioned archive.')
    const rows = db.prepare(`select key,version,coalesce(total,length(bytes)) size from object_versions v
      where bucket=? and not exists (select 1 from archive_replica r where r.bucket=v.bucket and
      r.key=v.key and r.version=v.version and r.destination=?) order by version limit 100`).all(bucket,destination)
    for (const row of rows) {
      const meta = await local(row,'HEAD')
      const digest = meta.headers.get('x-mediaex-sha256')
      if (!digest || !versionPattern.test(row.version)) throw new Error('Source version lacks a fingerprint.')
      const key = 'agreements/'+createHash('sha256').update(JSON.stringify([workspace,bucket])).digest('hex')+'/'+row.version
      let head = await remote('HEAD','objects',{key})
      if (head.status === 404) {
        if (row.size <= partSize) {
          const read = await local(row,'GET')
          const bytes = new Uint8Array(await read.arrayBuffer())
          await checked(await remote('PUT','objects',{key},bytes,{'if-none-match':'*'}),[202,204,412])
        } else {
          const init = await checked(await remote('POST','uploads',{key,size:String(row.size),partSize:String(partSize)},undefined,{'if-none-match':'*'}),[201])
          const {uploadId,partSize:accepted} = await init.json()
          if (!versionPattern.test(uploadId) || accepted !== partSize) throw new Error('Invalid replica multipart session.')
          try {
            for (let start=0; start<row.size; start+=partSize) {
              const read = await local(row,'GET','bytes='+start+'-'+Math.min(row.size-1,start+partSize-1))
              const bytes = new Uint8Array(await read.arrayBuffer())
              const part = String(1+start/partSize)
              const response = await checked(await remote('PUT','uploads',{uploadId,part,sha256:createHash('sha256').update(bytes).digest('hex')},bytes),[200])
              await response.body?.cancel()
            }
            const done = await checked(await remote('POST','uploads',{uploadId}),[200,202,412])
            await done.body?.cancel()
            if (done.status===412) await (await remote('DELETE','uploads',{uploadId})).body?.cancel()
          } catch (error) {
            await remote('DELETE','uploads',{uploadId}).then(r=>r.body?.cancel()).catch(()=>{})
            throw error
          }
        }
        head = await remote('HEAD','objects',{key})
      }
      await checked(head,[200])
      const remoteVersion = head.headers.get('x-mediaex-version-id')
      if (!remoteVersion || !versionPattern.test(remoteVersion)) throw new Error('Destination did not confirm an archive version.')
      const read = await checked(await remote('GET','objects',{key,versionId:remoteVersion}),[200])
      const hash = createHash('sha256')
      let size = 0
      for await (const chunk of read.body) { size += chunk.length; hash.update(chunk) }
      if (size !== row.size || hash.digest('hex') !== digest) throw new Error('Replica read-back failed integrity verification.')
      db.prepare('insert or ignore into archive_replica values(?,?,?,?,?,?,?)').run(bucket,row.key,row.version,destination,remoteVersion,digest,Date.now())
    }
    return rows.length
  } finally { db.close() }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {MEDIAEX_ARCHIVE_WORKSPACE:workspace, MEDIAEX_ARCHIVE_BUCKET:bucket,
    MEDIAEX_ARCHIVE_REPLICA_URL:destination, MEDIAEX_ARCHIVE_REPLICA_KEY:token} = process.env
  console.log('Versions verified:',await replicateArchive(workspace,bucket,destination,token))
}
