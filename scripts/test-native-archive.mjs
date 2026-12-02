import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { mkdtemp, rm, readdir, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { nativeBuckets, bucketUsage } from '../backend/media/native-buckets.mts'
import { backupCatalog } from './backup-native-catalog.mjs'

test('archive versions survive inline and multipart replacements, deletion attempts and online backup', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'mx-archive-'))
  const previous = process.env.MEDIA_DIR
  process.env.MEDIA_DIR = root
  t.after(async () => {
    if (previous === undefined) delete process.env.MEDIA_DIR
    else process.env.MEDIA_DIR = previous
    await rm(root, {recursive:true,force:true})
  })
  function call(method, resource, query, body) {
    const request = new Request('http://fixture/?'+new URLSearchParams(query), {method,body})
    return nativeBuckets(request, 'workspace', ['agreements', ...(resource ? [resource] : [])], run => run(async () => {}))
  }
  const key = 'agreement.pdf'
  await call('PUT', null, {mode:'archive'})
  const first = await call('PUT', 'objects', {key}, 'first')
  const versionId = first.headers.get('x-mediaex-version-id')
  assert.ok(versionId)
  const {uploadId} = await (await call('POST','uploads',{key,size:'6'})).json()
  await call('PUT','uploads',{uploadId,part:'1'},'second')
  const finished = await (await call('POST','uploads',{uploadId})).json()
  assert.equal(finished.versionId,uploadId)
  assert.equal(finished.sha256,createHash('sha256').update('second').digest('hex'))
  await call('PUT','objects',{key},'third')
  assert.equal(bucketUsage('workspace'),16)
  assert.equal((await (await call('POST','uploads',{uploadId})).json()).versionId,uploadId)
  await assert.rejects(call('DELETE','objects',{key}),{status:409})
  await assert.rejects(call('DELETE',null,{}),{status:409})
  for (const [version,text] of [[versionId,'first'],[uploadId,'second']]) {
    assert.equal(await (await call('GET','objects',{key,versionId:version})).text(),text)
  }
  const dir = path.join(root,'.native-buckets')
  const [file] = (await readdir(dir)).filter(name=>name.endsWith('.sqlite'))
  const restore = path.join(root,'restore','.native-buckets')
  await mkdir(path.dirname(restore))
  await backupCatalog(path.join(dir,file),restore)
  await call('PUT','objects',{key},'after snapshot')
  process.env.MEDIA_DIR = path.dirname(restore)
  assert.equal(await (await call('GET','objects',{key})).text(),'third')
  assert.equal(await (await call('GET','objects',{key,versionId:uploadId})).text(),'second')
})
