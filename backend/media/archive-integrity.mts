import { createHash } from 'node:crypto'
import { HttpError } from './assets.mts'

export function expectedChecksums(headers: Headers) {
  const sha256 = headers.get('x-amz-checksum-sha256')
  const md5 = headers.get('content-md5')
  for (const [expected,length] of [[sha256,32],[md5,16]] as const) {
    if (expected === null) continue
    const bytes = Buffer.from(expected,'base64')
    if (bytes.length !== length || bytes.toString('base64') !== expected) throw new HttpError(400,'Invalid base64 checksum.')
  }
  return {sha256,md5}
}

export function checkBytes(headers: Headers, data: Buffer) {
  const expected = expectedChecksums(headers)
  for (const algorithm of ['sha256','md5'] as const) {
    if (expected[algorithm] !== null && createHash(algorithm).update(data).digest('base64') !== expected[algorithm]) {
      throw new HttpError(400,'Upload checksum mismatch.')
    }
  }
}
