import { Injectable, Logger } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { setting } from '../database'
import { AppError } from '../http'
import { appleClientSecret, kidOf, OidcError, pkceChallenge, signingKeys, verifyIdToken } from './oidc'
import { fingerprint, opaque, Sessions } from './sessions'

export type ProviderId = 'google' | 'apple'
export type Purpose = 'login' | 'link' | 'reauth'

export interface Provider {
  id: ProviderId
  /** Test double served by this API (mock) or the real provider. They never mix in one process. */
  mock: boolean
  clientId: string
  authorizationEndpoint: string
  tokenEndpoint: string
  jwksUri: string
  issuers: string[]
  scope: string
  pkce: boolean
  formPost: boolean
  redirectUri: string
  clientSecret: () => string
}

export interface ProviderIdentity {
  subject: string
  hint: string | null
  /** Lower-cased and only present when the provider vouches for it. */
  email: string | null
  name: string | null
}

const production = process.env.NODE_ENV === 'production'
const purposeLetter = { login: 'l', link: 'k', reauth: 'r' } as const
const providerLetter = { google: 'g', apple: 'a' } as const
const statePattern = /^([lkr])([ga])\.[a-f0-9]{64}$/
const fail = (reason: string) => { Logger.warn('OAuth ditolak: ' + reason); return new AppError(400, 'OAUTH_FAILED', 'Masuk dengan penyedia tidak berhasil. Coba lagi.') }

/** "mock" serves a local provider for development and tests. "real" talks to Google and Apple. */
export function oauthMode(): 'mock' | 'real' {
  const value = setting('RK_OAUTH_MODE') ?? (production ? 'real' : 'mock')
  if (value !== 'mock' && value !== 'real') throw Error('RK_OAUTH_MODE harus mock atau real.')
  if (production && value === 'mock') throw Error('Penyedia tiruan tidak boleh dipakai di produksi.')
  return value
}

export function maskEmail(email: string | null): string | null {
  if (!email) return null
  const [local, domain] = email.split('@')
  return local && domain ? local[0] + '***@' + domain : null
}

@Injectable()
export class OAuthService {
  /** Where this API can reach itself. Set after the server starts (needed only by the mock provider). */
  internalBase = ''
  readonly web = setting('WEB_ORIGIN') ?? 'http://127.0.0.1:3000'

  constructor(private readonly db: DataSource, private readonly sessions: Sessions) {}

  mode() { return oauthMode() }

  provider(id: ProviderId): Provider {
    const config = this.mode() === 'mock' ? this.mock(id) : this.real(id)
    if (!config) throw new AppError(503, 'PROVIDER_NOT_CONFIGURED', 'Penyedia ini belum dikonfigurasi.')
    return config
  }

  private mock(id: ProviderId): Provider {
    const idp = '/api/v1/mock-idp/' + id
    return {
      id, mock: true, clientId: 'mock-client-' + id, scope: id === 'apple' ? 'name email' : 'openid email profile',
      authorizationEndpoint: this.web + idp + '/authorize', tokenEndpoint: this.internalBase + idp + '/token',
      jwksUri: this.internalBase + idp + '/jwks', issuers: [this.web + idp], pkce: id === 'google', formPost: id === 'apple',
      redirectUri: id === 'apple' ? this.web + '/api/v1/auth/oauth/apple/callback' : this.web + '/oauth/callback',
      clientSecret: () => 'mock-secret'
    }
  }

  private real(id: ProviderId): Provider | null {
    if (id === 'google') {
      const clientId = setting('GOOGLE_CLIENT_ID')
      const secret = setting('GOOGLE_CLIENT_SECRET')
      if (!clientId || !secret) return null
      return { id, mock: false, clientId, scope: 'openid email profile', pkce: true, formPost: false,
        authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth', tokenEndpoint: 'https://oauth2.googleapis.com/token',
        jwksUri: 'https://www.googleapis.com/oauth2/v3/certs', issuers: ['https://accounts.google.com', 'accounts.google.com'],
        redirectUri: this.web + '/oauth/callback', clientSecret: () => secret }
    }
    const clientId = setting('APPLE_CLIENT_ID')
    const teamId = setting('APPLE_TEAM_ID')
    const keyId = setting('APPLE_KEY_ID')
    const privateKey = setting('APPLE_PRIVATE_KEY')?.replace(/\\n/g, '\n')
    if (!clientId || !teamId || !keyId || !privateKey) return null
    // Apple documents state and nonce but no PKCE. Name and email scopes require form_post.
    return { id, mock: false, clientId, scope: 'name email', pkce: false, formPost: true,
      authorizationEndpoint: 'https://appleid.apple.com/auth/authorize', tokenEndpoint: 'https://appleid.apple.com/auth/token',
      jwksUri: 'https://appleid.apple.com/auth/keys', issuers: ['https://appleid.apple.com'],
      redirectUri: this.web + '/api/v1/auth/oauth/apple/callback',
      clientSecret: () => appleClientSecret({ teamId, clientId, keyId, privateKey }) }
  }

  /** Starts a transaction. The state is random, only its hash is stored, and a cookie binds it to this browser. */
  async begin(purpose: Purpose, id: ProviderId, sessionId: string | null) {
    const provider = this.provider(id)
    const state = purposeLetter[purpose] + providerLetter[id] + '.' + opaque()
    const binding = opaque()
    const [row]: { txn: string | null }[] = await this.db.query('SELECT rk.oauth_begin($1,$2,$3,$4,$5) AS txn',
      [id, purpose, fingerprint(state), fingerprint(binding), sessionId])
    if (!row?.txn) throw new AppError(403, 'NOT_ALLOWED', 'Tindakan tidak diizinkan.')
    const nonce = this.sessions.mac('oauth-nonce', row.txn)
    const params: Record<string, string> = { client_id: provider.clientId, redirect_uri: provider.redirectUri,
      response_type: 'code', scope: provider.scope, state, nonce }
    if (provider.pkce) {
      params.code_challenge = pkceChallenge(this.sessions.mac('oauth-pkce', row.txn))
      params.code_challenge_method = 'S256'
    }
    if (provider.formPost) params.response_mode = 'form_post'
    // Apple rejects "+" for spaces, so encode with %20.
    const query = Object.entries(params).map(([key, value]) => key + '=' + encodeURIComponent(value)).join('&')
    return { authorizationUrl: provider.authorizationEndpoint + '?' + query, state, binding }
  }

  /**
   * Consumes the transaction first (single use even when the provider fails), then exchanges the code
   * and validates the id_token. Returns only the identity facts the app needs.
   */
  async finish(purpose: Purpose, id: ProviderId, code: string, state: string, binding: string | null,
    sessionId: string | null): Promise<ProviderIdentity> {
    const shape = statePattern.exec(state)
    if (!shape || shape[1] !== purposeLetter[purpose] || shape[2] !== providerLetter[id] || !binding) throw fail('state')
    const provider = this.provider(id)
    const [row]: { txn: string | null }[] = await this.db.query('SELECT rk.oauth_claim($1,$2,$3,$4,$5) AS txn',
      [fingerprint(state), fingerprint(binding), id, purpose, sessionId])
    if (!row?.txn) throw fail('transaction')
    const nonce = this.sessions.mac('oauth-nonce', row.txn)
    const verifier = this.sessions.mac('oauth-pkce', row.txn)
    const idToken = await this.exchange(provider, code, verifier)
    let claims
    try {
      const keys = await signingKeys(provider.jwksUri, kidOf(idToken))
      claims = verifyIdToken(idToken, { keys, issuers: provider.issuers, audience: provider.clientId, nonce })
    } catch (error) {
      if (error instanceof OidcError) throw fail(error.reason)
      throw new AppError(503, 'PROVIDER_UNAVAILABLE', 'Penyedia sedang tidak dapat dihubungi.')
    }
    const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : null
    const verified = claims.email_verified === true || claims.email_verified === 'true'
    if (email && !verified && purpose === 'login') {
      throw new AppError(422, 'OAUTH_EMAIL_UNVERIFIED', 'Email dari penyedia belum terverifikasi.')
    }
    const name = typeof claims.name === 'string' ? claims.name.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 100) : null
    return { subject: claims.sub, email: email && verified ? email : null, name: name || null, hint: email && verified ? maskEmail(email) : null }
  }

  private async exchange(provider: Provider, code: string, verifier: string): Promise<string> {
    const body = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: provider.redirectUri,
      client_id: provider.clientId, client_secret: provider.clientSecret() })
    if (provider.pkce) body.set('code_verifier', verifier)
    let response: Response
    try {
      response = await fetch(provider.tokenEndpoint, { method: 'POST', body, signal: AbortSignal.timeout(8000),
        headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' } })
    } catch {
      throw new AppError(503, 'PROVIDER_UNAVAILABLE', 'Penyedia sedang tidak dapat dihubungi.')
    }
    if (response.status >= 500) throw new AppError(503, 'PROVIDER_UNAVAILABLE', 'Penyedia sedang tidak dapat dihubungi.')
    if (!response.ok) throw fail('token_http_' + response.status)
    let token: unknown
    try { token = ((await response.json()) as { id_token?: unknown }).id_token } catch { throw fail('token_body') }
    if (typeof token !== 'string' || !token) throw fail('no_id_token')
    return token
  }
}
