import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Req, Res,
  UnauthorizedException } from '@nestjs/common'
import type { ServerResponse } from 'node:http'
import { DataSource } from 'typeorm'
import type { components } from '@rk/contracts'
import type { AuthenticatedRequest } from '../access.guard'
import { AppError } from '../http'
import { MeOauthDto, MeOauthStartDto, ReauthDto } from './dto'
import { OAuthService } from './oauth.service'
import { matchesPassword } from './password'
import { RateLimiter } from './rate-limit'
import { Sessions } from './sessions'

type Schema = components['schemas']
const reauthRequired = () => new AppError(403, 'REAUTH_REQUIRED', 'Masukkan kata sandi lagi untuk melanjutkan.')

/** Everything here acts on the caller's own account. Ids from the client are only ever compared inside that account. */
@Controller('me')
export class AccountController {
  constructor(private readonly db: DataSource, private readonly sessions: Sessions, private readonly oauth: OAuthService,
    private readonly limiter: RateLimiter) {}

  private outcome(result: string) {
    if (result === 'ok') return
    if (result === 'reauth') throw reauthRequired()
    if (result === 'missing') throw new NotFoundException()
    if (result === 'last') throw new AppError(409, 'LAST_LOGIN_METHOD', 'Tidak dapat memutus metode masuk terakhir.')
    throw new UnauthorizedException()
  }

  @Post('reauth') @HttpCode(200)
  async reauth(@Req() req: AuthenticatedRequest, @Body() dto: ReauthDto): Promise<Schema['Reauth']> {
    const { sessionId } = req.session
    this.limiter.check(req, sessionId, 'reauth', 8, 120)
    const [secret]: { digest: string | null }[] = await this.db.query('SELECT rk.reauth_secret($1) AS digest', [sessionId])
    if (!secret?.digest) throw new AppError(403, 'NO_PASSWORD', 'Akun ini tidak memakai kata sandi. Gunakan penyedia masuk.')
    if (!await matchesPassword(dto.password, secret.digest)) throw new AppError(403, 'INVALID_PASSWORD', 'Kata sandi tidak cocok.')
    const [row]: { until: Date | null }[] = await this.db.query('SELECT rk.reauth_mark($1) AS until', [sessionId])
    if (!row?.until) throw new UnauthorizedException()
    return { reauthenticatedUntil: new Date(row.until).toISOString() }
  }

  /** link needs a fresh re-authentication. reauth proves ownership through a provider the account already has. */
  @Post('oauth/start') @HttpCode(200)
  async oauthStart(@Req() req: AuthenticatedRequest, @Body() dto: MeOauthStartDto, @Res({ passthrough: true }) res: ServerResponse): Promise<Schema['Authorization']> {
    const { sessionId } = req.session
    this.limiter.check(req, sessionId, 'oauth-start', 20, 100)
    if (dto.purpose === 'link') {
      const [row]: { until: Date | null }[] = await this.db.query('SELECT rk.reauth_until($1) AS until', [sessionId])
      if (!row?.until) throw reauthRequired()
    }
    const { authorizationUrl, state, binding } = await this.oauth.begin(dto.purpose, dto.provider, sessionId)
    this.sessions.setOauthCookie(res, binding)
    return { authorizationUrl, state }
  }

  @Post('oauth') @HttpCode(200)
  async oauthFinish(@Req() req: AuthenticatedRequest, @Body() dto: MeOauthDto, @Res({ passthrough: true }) res: ServerResponse): Promise<Schema['OauthResult']> {
    const { sessionId } = req.session
    this.limiter.check(req, sessionId, 'oauth-finish', 20, 100)
    const purpose = dto.state[0] === 'k' ? 'link' : 'reauth'
    const binding = this.sessions.cookie(req, this.sessions.oauthCookie)
    this.sessions.setOauthCookie(res, null)
    const identity = await this.oauth.finish(purpose, dto.provider, dto.code, dto.state, binding, sessionId)
    if (purpose === 'reauth') {
      const [row]: { until: Date | null }[] = await this.db.query('SELECT rk.oauth_reauth($1,$2,$3) AS until', [sessionId, dto.provider, identity.subject])
      if (!row?.until) throw new AppError(403, 'NOT_ALLOWED', 'Akun penyedia ini bukan milik akunmu.')
      return { purpose, reauthenticatedUntil: new Date(row.until).toISOString() }
    }
    const [linked]: { result: string }[] = await this.db.query('SELECT rk.oauth_link($1,$2,$3,$4) AS result', [sessionId, dto.provider, identity.subject, identity.hint])
    if (linked.result === 'conflict' || linked.result === 'exists') throw new AppError(409, 'IDENTITY_IN_USE', 'Akun penyedia ini sudah dipakai akun lain.')
    this.outcome(linked.result)
    const items = await this.identities(sessionId)
    const mine = items.find(item => item.provider === dto.provider)
    const [until]: { until: Date }[] = await this.db.query('SELECT rk.reauth_until($1) AS until', [sessionId])
    return { purpose, reauthenticatedUntil: new Date(until.until).toISOString(), ...(mine ? { identity: mine } : {}) }
  }

  private async identities(sessionId: string): Promise<Schema['Identity'][]> {
    const rows: Schema['Identity'][] = await this.db.query('SELECT * FROM rk.identities_list($1)', [sessionId])
    return rows.map(({ id, provider, label, createdAt, canUnlink }) => ({ id, provider, label,
      createdAt: new Date(createdAt).toISOString(), canUnlink }))
  }

  @Get('identities')
  async listIdentities(@Req() req: AuthenticatedRequest): Promise<Schema['IdentityList']> {
    return { items: await this.identities(req.session.sessionId) }
  }

  @Delete('identities/:identityId') @HttpCode(204)
  async unlink(@Req() req: AuthenticatedRequest, @Param('identityId', new ParseUUIDPipe()) identityId: string) {
    const [row]: { result: string }[] = await this.db.query('SELECT rk.identity_unlink($1,$2) AS result', [req.session.sessionId, identityId])
    this.outcome(row.result)
  }

  @Get('sessions')
  async listSessions(@Req() req: AuthenticatedRequest): Promise<Schema['DeviceSessionList']> {
    const rows: (Omit<Schema['DeviceSession'], 'createdAt' | 'lastSeenAt' | 'expiresAt'> & { createdAt: Date, lastSeenAt: Date, expiresAt: Date })[] =
      await this.db.query('SELECT * FROM rk.sessions_list($1)', [req.session.sessionId])
    return { items: rows.map(row => ({ ...row, createdAt: new Date(row.createdAt).toISOString(),
      lastSeenAt: new Date(row.lastSeenAt).toISOString(), expiresAt: new Date(row.expiresAt).toISOString() })) }
  }

  @Delete('sessions/:sessionId') @HttpCode(204)
  async revoke(@Req() req: AuthenticatedRequest, @Param('sessionId', new ParseUUIDPipe()) target: string, @Res({ passthrough: true }) res: ServerResponse) {
    const [row]: { result: string }[] = await this.db.query('SELECT rk.sessions_revoke($1,$2) AS result', [req.session.sessionId, target])
    this.outcome(row.result)
    if (target === req.session.sessionId) this.sessions.clearCookies(res)
  }

  @Post('sessions/logout-others') @HttpCode(204)
  async logoutOthers(@Req() req: AuthenticatedRequest) {
    const [row]: { result: string }[] = await this.db.query('SELECT rk.sessions_revoke_many($1,false) AS result', [req.session.sessionId])
    this.outcome(row.result)
  }

  @Post('sessions/logout-all') @HttpCode(204)
  async logoutAll(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: ServerResponse) {
    const [row]: { result: string }[] = await this.db.query('SELECT rk.sessions_revoke_many($1,true) AS result', [req.session.sessionId])
    this.outcome(row.result)
    this.sessions.clearCookies(res)
  }
}
