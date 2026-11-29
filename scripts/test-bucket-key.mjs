import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { nativeBuckets } from '../backend/media/native-buckets.mts'
import { pool } from '../backend/auth.mts'
import { handleV1 } from '../backend/media/v1.mts'

test('an app key can identify its workspace but cannot manage buckets or reach workspace APIs', async t => {
  const token = 'mx_bucket_' + 'a'.repeat(32)
  const hash = createHash('sha256').update(token).digest('hex')
  t.mock.method(pool, 'query', async sql => {
    if (sql.includes('where hash =')) return { rows: [{ id: 'key_fixture', organizationId: 'test', name: 'support', scope: 'bucket', bucket: 'support', hash }] }
    if (sql.includes('workspace_admin')) return { rows: [] }
    if (sql.includes('mediaex_charge_key')) return { rows: [{wait: 0}] }
    if (sql.includes('from "organization"')) return { rows: [{name: 'Test'}] }
    throw Error('Unexpected database operation')
  })
  function call(method, route) {
    const path = '/api/v1/' + route
    return handleV1(new Request('http://fixture' + path, {method, headers: {authorization: 'Bearer ' + token}}), path.slice(1).split('/'))
  }
  assert.equal((await (await call('GET','whoami')).json()).key.bucket,'support')
  for (const [method, route] of [
    ['GET','assets'], ['GET','workflows'], ['GET','buckets'], ['PUT','buckets/support'],
    ['DELETE','buckets/support'], ['GET','buckets/other/objects'], ['POST','buckets/other/uploads'],
  ]) assert.equal((await call(method,route)).status,403,route)
  const previous = process.env.MEDIA_DIR
  const root = await mkdtemp(join(tmpdir(), 'mediaex-bucket-key-'))
  process.env.MEDIA_DIR = root
  try {
    await nativeBuckets(new Request('http://fixture', {method: 'PUT'}), 'test', ['support'], run => run(async () => {}))
    assert.equal((await call('GET', 'buckets/support/objects')).status,200)
  } finally {
    if (previous === undefined) delete process.env.MEDIA_DIR
    else process.env.MEDIA_DIR = previous
    await rm(root, {recursive:true, force:true})
  }
})
