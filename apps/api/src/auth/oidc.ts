import { createHash, createPublicKey, sign, timingSafeEqual, verify } from 'node:crypto'

/**
 * Minimal OpenID Connect helpers with no third-party dependency. Only RS256 is accepted, which is what
 * Google and Apple use. Anything else, including "none" and HS256 (algorithm confusion), is rejected.
 */

export type Jwk = { kty?:string, kid?:string, n?:string, e?:string, alg?:string, use?:string }

/** Reasons are for tests and server logs only. Clients always get a generic message. */
export class OidcError extends Error {
  readonly reason: string
  constructor(reason: string) {
    super(reason)
    this.reason = reason
  }
}

export const base64url = (value: Buffer | string) => Buffer.from(value).toString('base64url')
export const pkceChallenge = (verifier: string) => createHash('sha256').update(verifier).digest('base64url')

const decode = (part: string): Record<string, unknown> => {
  try {
    const value: unknown = JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
  } catch { /* fall through */ }
  throw new OidcError('malformed')
}

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

export interface IdTokenRules {
  keys: Jwk[]
  issuers: string[]
  audience: string
  nonce: string
  /** Seconds since epoch. Injectable for tests. */
  now?: number
}

export interface IdTokenClaims {
  sub: string
  email?: string
  email_verified?: boolean | string
  name?: string
  [claim: string]: unknown
}

export function verifyIdToken(token: string, rules: IdTokenRules): IdTokenClaims {
  if (token.length > 8192) throw new OidcError('too_long')
  const parts = token.split('.')
  if (parts.length !== 3 || parts.some(part => !/^[A-Za-z0-9_-]*$/.test(part))) throw new OidcError('malformed')
  const header = decode(parts[0])
  if (header.alg !== 'RS256') throw new OidcError('alg')
  if (typeof header.kid !== 'string' || !header.kid) throw new OidcError('kid')
  const jwk = rules.keys.find(key => key.kid === header.kid && key.kty === 'RSA' && (!key.alg || key.alg === 'RS256'))
  if (!jwk) throw new OidcError('unknown_key')
  let valid = false
  try {
    valid = verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]),
      createPublicKey({ key: jwk as never, format: 'jwk' }), Buffer.from(parts[2], 'base64url'))
  } catch { throw new OidcError('key') }
  if (!valid) throw new OidcError('signature')

  const claims = decode(parts[1])
  const now = rules.now ?? Math.floor(Date.now() / 1000)
  if (typeof claims.iss !== 'string' || !rules.issuers.includes(claims.iss)) throw new OidcError('issuer')
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  if (!audiences.includes(rules.audience)) throw new OidcError('audience')
  if (audiences.length > 1 && claims.azp !== rules.audience) throw new OidcError('azp')
  if (typeof claims.exp !== 'number' || claims.exp <= now - 60) throw new OidcError('expired')
  if (typeof claims.iat === 'number' && claims.iat > now + 300) throw new OidcError('issued_in_future')
  if (typeof claims.nonce !== 'string' || !same(claims.nonce, rules.nonce)) throw new OidcError('nonce')
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255) throw new OidcError('subject')
  return claims as IdTokenClaims
}

/** Apple "client secret": a short-lived ES256 JWT signed with the team key. */
export function appleClientSecret(options: { teamId: string, clientId: string, keyId: string, privateKey: string, now?: number }) {
  const now = options.now ?? Math.floor(Date.now() / 1000)
  const header = base64url(JSON.stringify({ alg: 'ES256', kid: options.keyId, typ: 'JWT' }))
  const payload = base64url(JSON.stringify({ iss: options.teamId, iat: now, exp: now + 300,
    aud: 'https://appleid.apple.com', sub: options.clientId }))
  const signature = sign('sha256', Buffer.from(header + '.' + payload), { key: options.privateKey, dsaEncoding: 'ieee-p1363' })
  return header + '.' + payload + '.' + base64url(signature)
}

const cache = new Map<string, { keys: Jwk[], at: number }>()

/** Keys are cached for an hour. An unknown kid triggers at most one refetch every 30 seconds. */
export async function signingKeys(uri: string, kid: string | undefined, fetcher: typeof fetch = fetch): Promise<Jwk[]> {
  const known = cache.get(uri)
  const now = Date.now()
  const fresh = known && now - known.at < 3_600_000
  if (fresh && (!kid || known.keys.some(key => key.kid === kid))) return known.keys
  if (known && now - known.at < 30_000) return known.keys
  const response = await fetcher(uri, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw new OidcError('jwks_http')
  const body: unknown = await response.json()
  const keys = (body as { keys?: unknown })?.keys
  if (!Array.isArray(keys)) throw new OidcError('jwks_shape')
  cache.set(uri, { keys: keys as Jwk[], at: now })
  return keys as Jwk[]
}

export function kidOf(token: string): string | undefined {
  try {
    const kid = decode(token.split('.')[0]).kid
    return typeof kid === 'string' ? kid : undefined
  } catch { return undefined }
}

export function forgetKeys() { cache.clear() }
