import type { DatabaseSync } from 'node:sqlite'
import { HttpError } from './assets.mts'

// Invoked inside the workspace write lock for changes. Only full workspace keys can
// reach the protection route. Ordinary app keys can create and read object versions.
export async function protection(db: DatabaseSync, req: Request, bucket: string, key: string, version: string, actor: string) {
  const args = [bucket,key,version]
  const body = req.method === 'PUT' ? await req.json().catch(()=>null) : null
  db.exec('begin immediate')
  try {
    const row = db.prepare('select retain_until,held from object_protection where bucket=? and key=? and version=?').get(...args)
    if (!row) throw new HttpError(404,'Timed archive version not found.')
    let until = Number(row.retain_until)
    let held = Boolean(row.held)
    if (req.method === 'PUT') {
      if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length ||
          Object.keys(body).some(k=>!['retainUntil','legalHold'].includes(k))) throw new HttpError(400,'Supply retainUntil or legalHold.')
      if ('retainUntil' in body) {
        const date = typeof body.retainUntil === 'string' ? Date.parse(body.retainUntil) : NaN
        if (!Number.isFinite(date) || date < until) throw new HttpError(400,'Retention can only be extended.')
        until = date
      }
      if ('legalHold' in body) {
        if (typeof body.legalHold !== 'boolean') throw new HttpError(400,'legalHold must be a boolean.')
        held = body.legalHold
      }
      db.prepare('update object_protection set retain_until=?, held=? where bucket=? and key=? and version=?').run(until,Number(held),...args)
    } else if (req.method === 'DELETE') {
      if (held || until > Date.now()) throw new HttpError(409,'This object version is protected.')
      const current = db.prepare('delete from object where bucket=? and key=? and version=?').run(...args)
      if (!current.changes) db.prepare('delete from object_history where bucket=? and key=? and version=?').run(...args)
      db.prepare('delete from object_protection where bucket=? and key=? and version=?').run(...args)
      db.prepare('delete from archive_replica where bucket=? and key=? and version=?').run(...args)
    } else if (req.method !== 'GET') throw new HttpError(405,'Unsupported protection operation.')
    if (req.method !== 'GET') db.prepare('insert into protection_event(bucket,key,version,actor,operation,retain_until,held,at) values (?,?,?,?,?,?,?,?)')
      .run(...args,actor,req.method,until,Number(held),Date.now())
    db.exec('commit')
    return req.method === 'DELETE' ? new Response(null,{status:204}) :
      Response.json({versionId:version, retainUntil:new Date(until).toISOString(), legalHold:held},{headers:{'Cache-Control':'no-store'}})
  } catch (error) { db.exec('rollback'); throw error }
}
