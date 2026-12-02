import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import path from 'node:path'
import { tmpdir } from 'node:os'
import test from 'node:test'
import { recoverArchive } from './recover-native-archive.mjs'
import { nativeBuckets } from '../backend/media/native-buckets.mts'
import { replicateArchive } from './replicate-native-archive.mjs'

test('receipt is pending until a second catalog serves identical version-pinned bytes',async t=>{
  const root=await mkdtemp(path.join(tmpdir(),'mx-replica-'))
  const target='https://fixture.example/api/v1/buckets/recovery'
  const env={MEDIA_DIR:process.env.MEDIA_DIR,MEDIAEX_ARCHIVE_REPLICA_URL:process.env.MEDIAEX_ARCHIVE_REPLICA_URL}
  process.env.MEDIA_DIR=root
  process.env.MEDIAEX_ARCHIVE_REPLICA_URL=target
  t.after(async()=>{
    for(const [key,value] of Object.entries(env)) {
      if(value===undefined) delete process.env[key]
      else process.env[key]=value
    }
    await rm(root,{recursive:true,force:true})
  })
  async function local(org,bucket,method,resource,query={},body,headers={}) {
    const req=new Request('https://fixture/?'+new URLSearchParams(query),{method,headers,body})
    return nativeBuckets(req,org,resource?[bucket,resource]:[bucket],run=>run(async()=>{}))
  }
  await local('signex','originals','PUT',null,{mode:'archive'})
  process.env.MEDIA_DIR=path.join(root,'secondary')
  await local('backup','recovery','PUT',null,{mode:'archive'})
  process.env.MEDIA_DIR=root
  const key='documents/contract'
  const bytes=randomBytes(1024*1024+1)
  const digest=createHash('sha256').update(bytes).digest('base64')
  await assert.rejects(local('signex','originals','PUT','objects',{key},bytes,{'x-amz-checksum-sha256':Buffer.alloc(32).toString('base64')}),{status:400})
  const write=await local('signex','originals','PUT','objects',{key},bytes,{'x-amz-checksum-sha256':digest})
  assert.equal(write.status,202)
  const version=write.headers.get('mediaex-version')
  assert.ok(version)
  const head=()=>local('signex','originals','HEAD','objects',{key,versionId:version})
  let corrupt=true
  const secondary=path.join(root,'secondary')
  async function transport(url,init) {
    const resource=url.pathname.split('/').pop()
    const previous=process.env.MEDIA_DIR
    process.env.MEDIA_DIR=secondary
    try {
      const response=await local('backup','recovery',init.method,resource,Object.fromEntries(url.searchParams),init.body,init.headers)
      if(init.method==='GET' && resource==='objects' && url.searchParams.has('versionId')) {
        if(corrupt) {await response.body.cancel(); return new Response('bad')}
      }
      return response
    } catch(error) {return new Response(null,{status:error.status || 500})} finally {process.env.MEDIA_DIR=previous}
  }
  const replicate=()=>replicateArchive('signex','originals',target,'fixture-token',transport)
  await assert.rejects(replicate(),/integrity verification/)
  assert.equal((await head()).headers.get('mediaex-durability'),'pending')
  corrupt=false
  assert.equal(await replicate(),1)
  assert.equal(await replicate(),0)
  assert.equal((await head()).headers.get('mediaex-durability'),'replicated')
  const replicaVersion=(await head()).headers.get('mediaex-replica-version')
  const directory=path.join(root,'recovered')
  const receipt={workspace:'signex',bucket:'originals',version,replicaVersion,sha256:createHash('sha256').update(bytes).digest('hex'),destination:target,token:'fixture-token',directory}
  process.env.MEDIA_DIR=path.join(root,'offline')
  await assert.rejects(head(),{status:404})
  await assert.rejects(recoverArchive({...receipt,workspace:'another-customer'},transport),/HTTP 404/)
  await assert.rejects(recoverArchive({...receipt,sha256:'0'.repeat(64)},transport),/verification/)
  await recoverArchive(receipt,transport)
  assert.deepEqual(await readFile(path.join(directory,'object')),bytes)
  assert.equal(JSON.parse(await readFile(path.join(directory,'verified.json'),'utf8')).version,version)
})
