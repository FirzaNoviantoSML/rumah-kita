import { Body, Controller, Get, NotFoundException, Param, Post, Query, Res } from '@nestjs/common'
import { createHmac, generateKeyPairSync, randomBytes, sign } from 'node:crypto'
import type { ServerResponse } from 'node:http'
import { BootstrapRoute } from '../access.guard'
import { base64url, pkceChallenge } from './oidc'
import { OAuthService, oauthMode, type ProviderId } from './oauth.service'

/**
 * A local OpenID Connect provider for development and automated tests. It is NOT Google or Apple.
 * Every route answers 404 unless RK_OAUTH_MODE=mock, and production refuses mock mode entirely.
 * Fault personas exist to prove that the real validation code rejects bad tokens.
 */
const keys = generateKeyPairSync('rsa', { modulusLength: 2048 })
const rogue = generateKeyPairSync('rsa', { modulusLength: 2048 })
const KID = 'mock-1'
const jwk = { ...keys.publicKey.export({ format: 'jwk' }), kid: KID, alg: 'RS256', use: 'sig' }

interface Grant {
  provider: ProviderId, persona: string, email: string | null, name: string, fault: string,
  nonce: string, challenge: string | null, redirectUri: string, expires: number, used: boolean
}
const grants = new Map<string, Grant>()
const faults = ['none', 'expired', 'wrong-audience', 'wrong-issuer', 'bad-signature', 'wrong-nonce', 'unverified-email',
  'no-email', 'alg-none', 'alg-hs256', 'token-error']

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
const providers = (id: string): ProviderId => { if (id !== 'google' && id !== 'apple') throw new NotFoundException(); return id }

function jwt(header: Record<string, unknown>, claims: Record<string, unknown>, how: 'rsa' | 'rogue' | 'none' | 'hmac') {
  const head = base64url(JSON.stringify(header))
  const body = base64url(JSON.stringify(claims))
  const data = head + '.' + body
  if (how === 'none') return data + '.'
  if (how === 'hmac') return data + '.' + createHmac('sha256', JSON.stringify(jwk)).update(data).digest('base64url')
  return data + '.' + base64url(sign('RSA-SHA256', Buffer.from(data), how === 'rsa' ? keys.privateKey : rogue.privateKey))
}

type Query5 = Record<string, string | undefined>

@Controller('mock-idp')
export class MockIdpController {
  constructor(private readonly oauth: OAuthService) {}

  private enabled() { if (oauthMode() !== 'mock') throw new NotFoundException() }

  private page(res: ServerResponse, status: number, html: string) {
    res.statusCode = status
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'")
    res.end(html.replace('<meta charset=utf-8>','<meta charset=utf-8><link rel="icon" href="/logo.svg">'))
  }

  /** Validates request parameters against the configured test client. Returns an error text or null. */
  private check(id: ProviderId, params: Query5) {
    const provider = this.oauth.provider(id)
    if (params.client_id !== provider.clientId) return 'client_id tidak dikenal.'
    if (params.redirect_uri !== provider.redirectUri) return 'redirect_uri tidak terdaftar.'
    if (params.response_type !== 'code') return 'response_type harus code.'
    if (!params.state || params.state.length > 200 || !params.nonce || params.nonce.length > 200) return 'state atau nonce kosong.'
    if (provider.pkce && (!params.code_challenge || params.code_challenge_method !== 'S256')) return 'PKCE S256 wajib.'
    return null
  }

  @Get(':provider/authorize') @BootstrapRoute()
  authorize(@Param('provider') provider: string, @Query() query: Query5, @Res() res: ServerResponse) {
    this.enabled()
    const id = providers(provider)
    const problem = this.check(id, query)
    if (problem) return this.page(res, 400, '<!doctype html><meta charset=utf-8><title>Penyedia uji</title><p>' + escape(problem))
    const hidden = ['client_id', 'redirect_uri', 'response_type', 'state', 'nonce', 'code_challenge', 'code_challenge_method', 'scope', 'response_mode']
      .filter(key => query[key] !== undefined).map(key => `<input type=hidden name="${key}" value="${escape(String(query[key]))}">`).join('')
    const label = id === 'google' ? 'Google' : 'Apple'
    this.page(res, 200, `<!doctype html><html lang=id><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>Penyedia uji ${label}</title><style>
body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#faf8f3;color:#243e35;display:grid;place-items:center;min-height:100vh}
main{width:min(26rem,92vw);background:#fff;border:1px solid #e2e4db;border-radius:1.25rem;padding:1.5rem}
h1{font-size:1.25rem;margin:.25rem 0 1rem}.warn{background:#fae4d7;border-radius:.75rem;padding:.6rem .8rem;font-size:.875rem}
label{display:block;font-weight:700;font-size:.875rem;margin-top:.75rem}input,select{width:100%;box-sizing:border-box;min-height:2.75rem;padding:.5rem .75rem;border:1px solid #b9c4bb;border-radius:.75rem;font:inherit}
.row{display:flex;gap:.75rem;margin-top:1.25rem}button{flex:1;min-height:2.75rem;border:0;border-radius:.75rem;font:700 1rem system-ui;cursor:pointer}
.ok{background:#28614d;color:#fff}.no{background:#e3eedd;color:#243e35}
</style><main><p class=warn>Penyedia uji lokal RumahKita. Ini bukan ${label} dan tidak memakai akun nyata.</p>
<h1>Masuk dengan ${label} (uji)</h1><form method=post action="">${hidden}
<label for=persona>Nama pengguna uji</label><input id=persona name=persona value="dina" pattern="[a-z0-9\\-]{3,40}" required>
<label for=email>Email (opsional)</label><input id=email name=email type=email placeholder="dina.uji@example.test">
<label for=name>Nama tampilan</label><input id=name name=name value="Dina Uji" maxlength=100>
<label for=fault>Skenario kegagalan (khusus pengujian)</label><select id=fault name=fault>${faults.map(f => `<option>${f}</option>`).join('')}</select>
<div class=row><button class=ok name=decision value=approve>Setujui</button><button class=no name=decision value=deny>Batalkan</button></div></form></main></html>`)
  }

  @Post(':provider/authorize') @BootstrapRoute()
  decide(@Param('provider') provider: string, @Body() body: Query5, @Res() res: ServerResponse) {
    this.enabled()
    const id = providers(provider)
    const problem = this.check(id, body)
    if (problem) return this.page(res, 400, '<!doctype html><meta charset=utf-8><p>' + escape(problem))
    const target = new URL(this.oauth.provider(id).redirectUri)
    const result: Record<string, string> = { state: body.state as string }
    if (body.decision !== 'approve') result.error = 'access_denied'
    else {
      const persona = /^[a-z0-9-]{3,40}$/.test(body.persona ?? '') ? body.persona as string : 'dina'
      const code = randomBytes(24).toString('hex')
      const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email ?? '') ? (body.email as string).toLowerCase() : null
      grants.set(code, { provider: id, persona, email, name: (body.name ?? '').slice(0, 100),
        fault: faults.includes(body.fault ?? '') ? body.fault as string : 'none', nonce: body.nonce as string,
        challenge: body.code_challenge ?? null, redirectUri: target.toString(), expires: Date.now() + 60_000, used: false })
      result.code = code
    }
    if (id === 'google') {
      for (const [key, value] of Object.entries(result)) target.searchParams.set(key, value)
      res.statusCode = 303
      res.setHeader('Location', target.toString())
      res.setHeader('Referrer-Policy', 'no-referrer')
      return res.end()
    }
    // Apple posts the result to the redirect URI (response_mode=form_post).
    const fields = Object.entries(result).map(([key, value]) => `<input type=hidden name="${key}" value="${escape(value)}">`).join('')
    this.page(res, 200, `<!doctype html><meta charset=utf-8><title>Mengalihkan…</title><form id=f method=post action="${escape(target.toString())}">${fields}<noscript><button>Lanjutkan</button></noscript></form><script>document.getElementById('f').submit()</script>`)
  }

  @Post(':provider/token') @BootstrapRoute()
  token(@Param('provider') provider: string, @Body() body: Query5, @Res() res: ServerResponse) {
    this.enabled()
    const id = providers(provider)
    const config = this.oauth.provider(id)
    const reply = (status: number, value: unknown) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'no-store')
      res.end(JSON.stringify(value))
    }
    const grant = grants.get(body.code ?? '')
    if (body.grant_type !== 'authorization_code' || body.client_id !== config.clientId || body.client_secret !== 'mock-secret'
      || !grant || grant.used || grant.provider !== id || grant.expires < Date.now() || grant.redirectUri !== body.redirect_uri) {
      return reply(400, { error: 'invalid_grant' })
    }
    grant.used = true
    if (grant.challenge && (!body.code_verifier || pkceChallenge(body.code_verifier) !== grant.challenge)) return reply(400, { error: 'invalid_grant' })
    if (grant.fault === 'token-error') return reply(500, { error: 'server_error' })
    const now = Math.floor(Date.now() / 1000)
    const issuer = this.oauth.web + '/api/v1/mock-idp/' + id
    const email = grant.email ?? grant.persona + '.mock@example.test'
    const claims: Record<string, unknown> = { iss: issuer, aud: config.clientId, sub: 'mock-' + id + '-' + grant.persona,
      iat: now, exp: now + 3600, nonce: grant.nonce, name: grant.name || undefined,
      email, email_verified: id === 'apple' ? 'true' : true }
    let how: 'rsa' | 'rogue' | 'none' | 'hmac' = 'rsa'
    let header: Record<string, unknown> = { alg: 'RS256', kid: KID, typ: 'JWT' }
    switch (grant.fault) {
      case 'expired': claims.exp = now - 3600; claims.iat = now - 7200; break
      case 'wrong-audience': claims.aud = 'client-lain'; break
      case 'wrong-issuer': claims.iss = 'https://penyedia.palsu.invalid'; break
      case 'bad-signature': how = 'rogue'; break
      case 'wrong-nonce': claims.nonce = 'nonce-lain'; break
      case 'unverified-email': claims.email_verified = id === 'apple' ? 'false' : false; break
      case 'no-email': delete claims.email; delete claims.email_verified; break
      case 'alg-none': how = 'none'; header = { alg: 'none', kid: KID }; break
      case 'alg-hs256': how = 'hmac'; header = { alg: 'HS256', kid: KID }; break
    }
    reply(200, { access_token: 'mock-access', token_type: 'Bearer', expires_in: 3600, id_token: jwt(header, claims, how) })
  }

  @Get(':provider/jwks') @BootstrapRoute()
  jwks(@Param('provider') provider: string) {
    this.enabled()
    providers(provider)
    return { keys: [jwk] }
  }
}
