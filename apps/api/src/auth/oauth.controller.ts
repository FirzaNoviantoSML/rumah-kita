import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { components } from '@rk/contracts'
import { ExternalCallback, PublicAuth } from '../access.guard'
import { AppleCallbackDto, OauthDto, OauthStartDto } from './dto'
import { OAuthService } from './oauth.service'
import { RateLimiter } from './rate-limit'
import { deviceLabel, Sessions } from './sessions'

@Controller('auth/oauth')
export class OAuthController {
  constructor(private readonly oauth: OAuthService, private readonly sessions: Sessions, private readonly limiter: RateLimiter) {}

  @Post('start') @PublicAuth() @HttpCode(200)
  async start(@Req() req: IncomingMessage, @Body() dto: OauthStartDto, @Res({ passthrough: true }) res: ServerResponse): Promise<components['schemas']['Authorization']> {
    this.limiter.check(req, req.socket.remoteAddress ?? 'local', 'oauth-start', 100, 100)
    const { authorizationUrl, state, binding } = await this.oauth.begin('login', dto.provider, null)
    this.sessions.setOauthCookie(res, binding)
    return { authorizationUrl, state }
  }

  /** Sign in or sign up. Never merges with an existing account by email. */
  @Post() @PublicAuth() @HttpCode(200)
  async finish(@Req() req: IncomingMessage, @Body() dto: OauthDto, @Res({ passthrough: true }) res: ServerResponse) {
    this.limiter.check(req, req.socket.remoteAddress ?? 'local', 'oauth-finish', 100, 100)
    const binding = this.sessions.cookie(req, this.sessions.oauthCookie)
    // The transaction is single use whatever happens next, so the cookie is always cleared.
    this.sessions.setOauthCookie(res, null)
    const identity = await this.oauth.finish('login', dto.provider, dto.code, dto.state, binding, null)
    const { session } = await this.sessions.startOAuth({ provider: dto.provider, ...identity }, deviceLabel(req.headers['user-agent']), res)
    return session
  }

  /**
   * Apple posts the result across sites, so SameSite=Lax cookies are not sent here. This route only relays
   * the one-time code to the web page. Browser binding, state and token checks happen in POST /auth/oauth.
   */
  @Post('apple/callback') @ExternalCallback() @HttpCode(303)
  apple(@Body() dto: AppleCallbackDto, @Res() res: ServerResponse) {
    const target = new URL(this.sessions.web + '/oauth/callback')
    target.searchParams.set('provider', 'apple')
    if (dto.code && dto.state && !dto.error) {
      target.searchParams.set('code', dto.code)
      target.searchParams.set('state', dto.state)
    } else {
      target.searchParams.set('error', dto.error === 'user_cancelled_authorize' || dto.error === 'access_denied' ? 'access_denied' : 'failed')
    }
    res.statusCode = 303
    res.setHeader('Location', target.toString())
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.end()
  }
}
