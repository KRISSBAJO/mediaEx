import { createHash } from 'node:crypto'

export function replicaBase(destination) {
  const base = new URL(destination)
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash ||
      !/^\/api\/v1\/buckets\/[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(base.pathname)) {
    throw new Error('Expected an HTTPS native bucket URL.')
  }
  return base
}

export function replicaKey(workspace, bucket, version) {
  if (!workspace || !bucket || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(version)) {
    throw new Error('Expected a workspace, source bucket and version ID.')
  }
  const namespace = createHash('sha256').update(JSON.stringify([workspace,bucket])).digest('hex')
  // This prefix is part of the original replica key format, including non-document objects.
  return 'agreements/'+namespace+'/'+version
}
