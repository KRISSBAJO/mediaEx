import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp,rm } from 'node:fs/promises'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { nativeBuckets,openCatalog } from '../backend/media/native-buckets.mts'

test('timed versions, including multipart history, honor holds and retention independently',async t=>{
  const root=await mkdtemp(path.join(tmpdir(),'mx-retention-'))
  const previous=process.env.MEDIA_DIR
  process.env.MEDIA_DIR=root
  t.after(async()=>{if(previous===undefined) delete process.env.MEDIA_DIR; else process.env.MEDIA_DIR=previous; await rm(root,{recursive:true,force:true})})
  const call=(method,resource,params,body,actor='key_fixture')=>nativeBuckets(
    new Request('http://fixture/?'+new URLSearchParams(params),{method,body}),'tenant',
    resource?['legal',resource]:['legal'], run=>run(async()=>{}),actor)
  await call('PUT',null,{mode:'archive',retentionDays:'30'})
  await assert.rejects(call('PUT',null,{mode:'archive',retentionDays:'1'}),{status:409})
  const key='report'
  const {uploadId}=await (await call('POST','uploads',{key,size:'1'})).json()
  await call('PUT','uploads',{uploadId,part:'1'},'a')
  await call('POST','uploads',{uploadId})
  const ref={key,versionId:uploadId}
  const info=await (await call('GET','protection',ref)).json()
  assert.ok(Date.parse(info.retainUntil)>Date.now()+29*86400000)
  await assert.rejects(call('PUT','protection',ref,JSON.stringify({retainUntil:new Date().toISOString()})),{status:400})
  await assert.rejects(call('PUT','protection',ref,'{"legalHold":true}',''),{status:403})
  await call('PUT','protection',ref,'{"legalHold":true}')
  await call('PUT','objects',{key},'b')
  await assert.rejects(call('DELETE','protection',ref),{status:409})
  const db=openCatalog('tenant')
  try {
    // Simulate expiration only in this isolated catalog; the public API cannot shorten a term.
    db.prepare('update object_protection set retain_until=0 where version=?').run(uploadId)
    assert.throws(()=>db.prepare('delete from object_history where version=?').run(uploadId),/protected/)
  } finally {db.close()}
  await assert.rejects(call('DELETE','protection',ref),{status:409})
  await call('PUT','protection',ref,'{"legalHold":false}')
  assert.equal((await call('DELETE','protection',ref)).status,204)
  await assert.rejects(call('GET','objects',ref),{status:404})
  assert.equal(await (await call('GET','objects',{key})).text(),'b')
  const verify=openCatalog('tenant')
  try {
    assert.equal(verify.prepare('select count(*) n from part where upload=?').get(uploadId).n,0)
    assert.equal(verify.prepare('select count(*) n from protection_event where version=? and actor=?').get(uploadId,'key_fixture').n,3)
  } finally {verify.close()}
})
