import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'
import { replicaBase, replicaKey } from './archive-replica-location.mjs'

// Recovery only depends on the replica and the receipt retained by the caller.
export async function recoverArchive({workspace,bucket,version,replicaVersion,sha256,destination,token,directory}, send=fetch) {
  if (!token || !directory || !/^[a-f0-9]{64}$/.test(sha256) || !/^[a-f0-9-]{36}$/.test(replicaVersion)) {
    throw new Error('Expected a verified receipt, private replica key and new output directory.')
  }
  const url = replicaBase(destination)
  url.pathname += '/objects'
  url.search = new URLSearchParams({key:replicaKey(workspace,bucket,version),versionId:replicaVersion}).toString()
  const response = await send(url,{method:'GET',headers:{authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(120000)})
  if (response.status !== 200 || !response.body || response.headers.get('mediaex-version') !== replicaVersion) {
    await response.body?.cancel()
    throw new Error('Replica could not serve the requested version (HTTP '+response.status+').')
  }
  try { await mkdir(directory,{mode:0o700}) }
  catch(error) { await response.body.cancel(); throw error }
  try {
    const hash = createHash('sha256')
    const hashing = new Transform({transform(chunk,encoding,done){hash.update(chunk);done(null,chunk)}})
    await pipeline(response.body,hashing,createWriteStream(path.join(directory,'object'),{flags:'wx',mode:0o600}))
    if (hash.digest('hex') !== sha256) throw new Error('Recovered bytes failed SHA-256 verification.')
    await writeFile(path.join(directory,'verified.json'),JSON.stringify({workspace,bucket,version,replicaVersion,sha256}),{flag:'wx',mode:0o600})
  } catch (error) { await rm(directory,{force:true,recursive:true}); throw error }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [workspace,bucket,version,replicaVersion,sha256,directory] = process.argv.slice(2)
  await recoverArchive({workspace,bucket,version,replicaVersion,sha256,directory,
    destination:process.env.MEDIAEX_ARCHIVE_REPLICA_URL,token:process.env.MEDIAEX_ARCHIVE_REPLICA_KEY})
  console.log('Recovered and verified the requested object version.')
}
