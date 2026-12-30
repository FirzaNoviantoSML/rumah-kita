import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHmac, generateKeyPairSync, sign, verify } from 'node:crypto'
import { appleClientSecret, base64url, forgetKeys, OidcError, pkceChallenge, signingKeys, verifyIdToken, type Jwk } from '../src/auth/oidc'

const pair = generateKeyPairSync('rsa', { modulusLength: 2048 })
const other = generateKeyPairSync('rsa', { modulusLength: 2048 })
const jwk: Jwk = { ...(pair.publicKey.export({ format: 'jwk' }) as Jwk), kid: 'k1', alg: 'RS256' }
const now = 1_800_000_000
const rules = { keys: [jwk], issuers: ['https://issuer.example'], audience: 'client-1', nonce: 'n-0', now }
const good = { iss: 'https://issuer.example', aud: 'client-1', sub: 'user-1', iat: now - 10, exp: now + 600, nonce: 'n-0', email: 'a@example.test' }

function token(claims: Record<string, unknown>, header: Record<string, unknown> = { alg: 'RS256', kid: 'k1' }, key = pair.privateKey) {
  const data = base64url(JSON.stringify(header)) + '.' + base64url(JSON.stringify(claims))
  return data + '.' + base64url(sign('RSA-SHA256', Buffer.from(data), key))
}
const rejects = (value: string, reason: string, override = {}) =>
  assert.throws(() => verifyIdToken(value, { ...rules, ...override }), (error: unknown) => error instanceof OidcError && error.reason === reason, reason)

test('PKCE S256 cocok dengan vektor uji RFC 7636', () => {
  assert.equal(pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
})

test('id_token yang sah diterima dan klaim dikembalikan', () => {
  assert.equal(verifyIdToken(token(good), rules).sub, 'user-1')
})

test('masa berlaku: toleransi 60 detik, lewat dari itu ditolak, iat jauh di depan ditolak', () => {
  assert.equal(verifyIdToken(token({ ...good, exp: now - 30 }), rules).sub, 'user-1')
  rejects(token({ ...good, exp: now - 120 }), 'expired')
  rejects(token({ ...good, exp: undefined }), 'expired')
  rejects(token({ ...good, iat: now + 3600 }), 'issued_in_future')
})

test('issuer, audience dan azp diperiksa', () => {
  rejects(token({ ...good, iss: 'https://lain.example' }), 'issuer')
  rejects(token({ ...good, iss: undefined }), 'issuer')
  rejects(token({ ...good, aud: 'client-2' }), 'audience')
  rejects(token({ ...good, aud: ['client-2', 'client-3'] }), 'audience')
  rejects(token({ ...good, aud: ['client-1', 'client-2'] }), 'azp')
  assert.equal(verifyIdToken(token({ ...good, aud: ['client-1', 'client-2'], azp: 'client-1' }), rules).sub, 'user-1')
  const many = rules.issuers.concat('accounts.example')
  assert.equal(verifyIdToken(token({ ...good, iss: 'accounts.example' }), { ...rules, issuers: many }).sub, 'user-1')
})

test('nonce dan subjek diperiksa', () => {
  rejects(token({ ...good, nonce: 'n-1' }), 'nonce')
  rejects(token({ ...good, nonce: undefined }), 'nonce')
  rejects(token({ ...good, sub: undefined }), 'subject')
  rejects(token({ ...good, sub: 'x'.repeat(256) }), 'subject')
})

test('tanda tangan: payload diubah, kunci lain dan kid tidak dikenal ditolak', () => {
  const [head, , signature] = token(good).split('.')
  rejects(head + '.' + base64url(JSON.stringify({ ...good, sub: 'orang-lain' })) + '.' + signature, 'signature')
  rejects(token(good, { alg: 'RS256', kid: 'k1' }, other.privateKey), 'signature')
  rejects(token(good, { alg: 'RS256', kid: 'k2' }), 'unknown_key')
  rejects(token(good, { alg: 'RS256' }), 'kid')
  rejects(token(good), 'unknown_key', { keys: [{ ...jwk, kty: 'EC' }] })
  rejects(token(good), 'unknown_key', { keys: [{ ...jwk, alg: 'RS512' }] })
})

test('serangan algoritma: none, HS256 dengan kunci publik, dan algoritma lain ditolak', () => {
  const data = base64url(JSON.stringify({ alg: 'none', kid: 'k1' })) + '.' + base64url(JSON.stringify(good))
  rejects(data + '.', 'alg')
  const hs = base64url(JSON.stringify({ alg: 'HS256', kid: 'k1' })) + '.' + base64url(JSON.stringify(good))
  rejects(hs + '.' + createHmac('sha256', JSON.stringify(jwk)).update(hs).digest('base64url'), 'alg')
  rejects(token(good, { alg: 'RS384', kid: 'k1' }), 'alg')
  rejects(token(good, { alg: 'ES256', kid: 'k1' }), 'alg')
})

test('token cacat atau terlalu panjang ditolak tanpa melempar galat lain', () => {
  for (const value of ['', 'a', 'a.b', 'a.b.c.d', '###.###.###', 'e30.e30.']) {
    assert.throws(() => verifyIdToken(value, rules), OidcError, value)
  }
  rejects('a'.repeat(9000), 'too_long')
  rejects(base64url('bukan json') + '.' + base64url('{}') + '.x', 'malformed')
  rejects(base64url('[1]') + '.' + base64url('{}') + '.x', 'malformed')
})

test('client secret Apple: ES256, berlaku singkat dan dapat diverifikasi dengan kunci publik', () => {
  const ec = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const pem = ec.privateKey.export({ format: 'pem', type: 'pkcs8' }).toString()
  const secret = appleClientSecret({ teamId: 'TEAM123456', clientId: 'id.layanan.uji', keyId: 'KEY1234567', privateKey: pem, now })
  const [head, body, signature] = secret.split('.')
  const header = JSON.parse(Buffer.from(head, 'base64url').toString())
  const claims = JSON.parse(Buffer.from(body, 'base64url').toString())
  assert.deepEqual(header, { alg: 'ES256', kid: 'KEY1234567', typ: 'JWT' })
  assert.deepEqual(claims, { iss: 'TEAM123456', iat: now, exp: now + 300, aud: 'https://appleid.apple.com', sub: 'id.layanan.uji' })
  assert.equal(Buffer.from(signature, 'base64url').length, 64, 'tanda tangan IEEE P1363')
  assert.ok(verify('sha256', Buffer.from(head + '.' + body), { key: ec.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')))
})

test('cache JWKS: tidak mengambil ulang saat kid dikenal dan membatasi pengambilan ulang untuk kid tak dikenal', async () => {
  forgetKeys()
  let calls = 0
  const fetcher = (async () => { calls++; return new Response(JSON.stringify({ keys: [jwk] }), { status: 200 }) }) as unknown as typeof fetch
  assert.equal((await signingKeys('https://jwks.example/a', 'k1', fetcher)).length, 1)
  await signingKeys('https://jwks.example/a', 'k1', fetcher)
  await signingKeys('https://jwks.example/a', undefined, fetcher)
  assert.equal(calls, 1)
  await signingKeys('https://jwks.example/a', 'tidak-ada', fetcher)
  await signingKeys('https://jwks.example/a', 'tidak-ada', fetcher)
  assert.equal(calls, 1, 'kid tak dikenal tidak memicu pengambilan ulang beruntun')
  const broken = (async () => new Response('x', { status: 500 })) as unknown as typeof fetch
  await assert.rejects(signingKeys('https://jwks.example/b', 'k1', broken), OidcError)
  const shape = (async () => new Response(JSON.stringify({ salah: 1 }), { status: 200 })) as unknown as typeof fetch
  await assert.rejects(signingKeys('https://jwks.example/c', 'k1', shape), OidcError)
  forgetKeys()
})
