import { Injectable, UnauthorizedException } from '@nestjs/common'
import { isUUID } from 'class-validator'
import { createHash, createHmac, randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { sign, verify } from 'jsonwebtoken'
import { DataSource } from 'typeorm'
import type { components } from '@rk/contracts'
import type { SessionState } from '../access'
import { SessionVerifier, type AuthenticatedRequest } from '../access.guard'
import { AppError } from '../http'
import { required, setting } from '../database'

type Issued = Pick<SessionState, 'sessionId'|'profileId'|'expiresAt'>
type Session = components['schemas']['Session']
const production = process.env.NODE_ENV === 'production'
const claims = {issuer:'rumahkita-api', audience:'rumahkita-web'}
export const opaque = () => randomBytes(32).toString('hex')
export const fingerprint = (value:string) => createHash('sha256').update(value).digest('hex')

@Injectable()
export class Sessions extends SessionVerifier {
  readonly origin = production ? required('WEB_ORIGIN') : setting('WEB_ORIGIN') ?? 'http://127.0.0.1:3000'
  readonly web = this.origin
  readonly refreshCookie = production ? '__Host-rk_refresh' : 'rk_refresh'
  // Readable by page scripts on purpose: it carries only the CSRF value, so a session survives closing every tab.
  readonly csrfCookie = production ? '__Host-rk_csrf' : 'rk_csrf'
  readonly oauthCookie = production ? '__Host-rk_oauth' : 'rk_oauth'
  private readonly secret = required('RK_AUTH_SECRET')
  private readonly signingKey = this.mac('jwt', 'v1')

  constructor(private readonly db:DataSource) {
    super()
    if (!/^[a-f0-9]{64}$/.test(this.secret)) throw Error('Konfigurasi RK_AUTH_SECRET tidak valid.')
    const url = new URL(this.origin)
    if (url.origin !== this.origin || (production ? url.protocol !== 'https:' :
      !['127.0.0.1','localhost'].includes(url.hostname))) throw Error('Periksa WEB_ORIGIN.')
  }

  mac(purpose:string, ...parts:string[]) {
    return createHmac('sha256', this.secret).update(JSON.stringify([purpose,...parts])).digest('hex')
  }

  private async lookup(id:string|null, token:string|null, csrf:string|null):Promise<SessionState|null> {
    const rows:SessionState[] = await this.db.query('SELECT st.*,rk.session_account(st."sessionId") AS "accountId" FROM rk.auth_state($1,$2,$3) st', [id,token,csrf])
    return rows[0] ?? null
  }

  async bearer(token:string) {
    let payload
    try {
      payload = verify(token,this.signingKey,{ ...claims, algorithms:['HS256'], maxAge:900 })
    } catch { return null }
    if (typeof payload === 'string' || !isUUID(payload.sid) || !payload.exp) return null
    const current = await this.lookup(payload.sid,null,null)
    return current && current.profileId === payload.sub ? current : null
  }

  async refresh(token:string,csrf:string) {
    return this.lookup(null,fingerprint(token),fingerprint(csrf))
  }

  /** Adds the refresh cookie (HttpOnly) and the CSRF cookie. Passing nulls clears both. */
  private setCookies(res:ServerResponse, refresh:string|null, csrf:string|null, expires:Date) {
    const secure = production ? '; Secure' : ''
    const until = '; Expires=' + expires.toUTCString()
    res.appendHeader('Set-Cookie', this.refreshCookie + '=' + (refresh ?? '') + '; Path=/; HttpOnly; SameSite=Lax' + secure + until)
    res.appendHeader('Set-Cookie', this.csrfCookie + '=' + (csrf ?? '') + '; Path=/; SameSite=Lax' + secure + until)
  }

  /** Browser binding for an OAuth transaction. Short lived and never readable by scripts. */
  setOauthCookie(res:ServerResponse, value:string|null) {
    const base = '; Path=/; HttpOnly; SameSite=Lax' + (production ? '; Secure' : '')
    res.appendHeader('Set-Cookie', this.oauthCookie + '=' + (value ?? '') + base + (value ? '; Max-Age=600' : '; Expires=' + new Date(0).toUTCString()))
  }

  cookie(req:IncomingMessage, name:string): string|null {
    const matches = (req.headers.cookie ?? '').split(';').map(x => x.trim()).filter(x => x.startsWith(name + '='))
    return matches.length === 1 ? matches[0].slice(name.length + 1) || null : null
  }

  private issue(row:Issued,token:string,csrfToken:string,res:ServerResponse): Session {
    const accessToken = sign({sid:row.sessionId},this.signingKey,
      {...claims,subject:row.profileId,algorithm:'HS256',expiresIn:900,jwtid:opaque()})
    this.setCookies(res, token, csrfToken, row.expiresAt)
    return {accessToken, expiresIn:900, csrfToken, profileId:row.profileId}
  }

  async start(email:string,digest:string|null,challenge:string|null,code:string|null,res:ServerResponse,label:string|null=null) {
    const token = opaque()
    const csrf = opaque()
    const [row]:Issued[] = await this.db.query('SELECT * FROM rk.auth_start($1,$2,$3,$4,$5,$6)',
      [email,digest,challenge,code,fingerprint(token),fingerprint(csrf)])
    // A failed OTP increments the retry counter in the committed statement.
    if (!row) throw new UnauthorizedException()
    await this.meta(row.sessionId,label,'email')
    return this.issue(row,token,csrf,res)
  }

  /** Masuk akun kelolaan dengan PIN. `digest` adalah hash yang baru saja diverifikasi dan diperiksa ulang di database. */
  async startPin(username:string,digest:string,res:ServerResponse,label:string|null=null) {
    const token = opaque()
    const csrf = opaque()
    const [row]:Issued[] = await this.db.query('SELECT * FROM rk.pin_start($1,$2,$3,$4)',
      [username,digest,fingerprint(token),fingerprint(csrf)])
    if (!row) throw new UnauthorizedException()
    await this.meta(row.sessionId,label,'pin')
    return this.issue(row,token,csrf,res)
  }

  /** Device label is informational. A failure here must never block sign in. */
  private async meta(sessionId:string,label:string|null,via:string) {
    try { await this.db.query('SELECT rk.session_meta($1,$2,$3)',[sessionId,label,via]) } catch { /* label stays empty */ }
  }

  /** Sign in or sign up with a verified provider identity. Never merges accounts by email. */
  async startOAuth(identity:{provider:'google'|'apple',subject:string,hint:string|null,email:string|null,name:string|null},
    label:string|null,res:ServerResponse) {
    const token = opaque()
    const csrf = opaque()
    const [row]:(Issued & {result:string})[] = await this.db.query('SELECT * FROM rk.oauth_login($1,$2,$3,$4,$5,$6,$7)',
      [identity.provider,identity.subject,identity.hint,identity.email,identity.name,fingerprint(token),fingerprint(csrf)])
    if (row?.result === 'link_required') throw new AppError(409,'OAUTH_LINK_REQUIRED','Email ini sudah punya akun. Masuk dulu, lalu hubungkan dari pengaturan akun.')
    if (!row?.sessionId) throw new UnauthorizedException()
    await this.meta(row.sessionId,label,identity.provider)
    return {created:row.result === 'created', session:this.issue(row,token,csrf,res)}
  }

  private async replace(req:AuthenticatedRequest, next:string|null) {
    const [result]:{ok:boolean}[] = await this.db.query('SELECT rk.auth_rotate($1,$2,$3) AS ok',
      [req.session.sessionId,fingerprint(req.refreshToken),next && fingerprint(next)])
    if (!result.ok) throw new UnauthorizedException()
  }

  async rotate(req:AuthenticatedRequest, res:ServerResponse) {
    const token = opaque()
    await this.replace(req,token)
    return this.issue(req.session,token,String(req.headers['x-csrf-token']),res)
  }

  /** Clears both session cookies, for example after the current device was signed out remotely. */
  clearCookies(res:ServerResponse) { this.setCookies(res,null,null,new Date(0)) }

  async logout(req:AuthenticatedRequest, res:ServerResponse) {
    await this.replace(req,null)
    this.clearCookies(res)
  }
}

/** Coarse "browser on system" label from the User-Agent. The raw header and the address are never stored. */
export function deviceLabel(userAgent:string|undefined): string|null {
  const ua = (userAgent ?? '').slice(0,512)
  if (!ua) return null
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\/|CriOS\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Peramban'
  const system = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux|X11/.test(ua) ? 'Linux' : 'perangkat tidak dikenal'
  return browser + ' di ' + system
}
