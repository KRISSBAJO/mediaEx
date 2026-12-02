import { backup, DatabaseSync } from 'node:sqlite'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

// Reserve a new snapshot directory; publish the catalog only after verification.
export async function backupCatalog(source, destination) {
  const dir = destination
  await mkdir(dir)
  const snapshot = path.join(dir, path.basename(source))
  try {
    const live = new DatabaseSync(source, {readOnly:true})
    try { await backup(live, snapshot) } finally { live.close() }
    const copy = new DatabaseSync(snapshot,{readOnly:true})
    try {
      if (copy.prepare('pragma integrity_check').all().some(row=>row.integrity_check !== 'ok')) {
        throw new Error('Catalog integrity check failed')
      }
    } finally { copy.close() }
    await writeFile(path.join(dir, 'complete.json'), JSON.stringify({catalog:path.basename(source)}), {flag:'wx'})
  } catch (error) { await rm(dir,{recursive:true,force:true}); throw error }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, ,source, destination] = process.argv
  if (!source || !destination) throw new Error('Expected source catalog and new snapshot directory')
  await backupCatalog(source,destination)
}
