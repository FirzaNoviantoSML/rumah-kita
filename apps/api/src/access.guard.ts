import { CanActivate, ExecutionContext, ForbiddenException, Injectable,
  Optional, SetMetadata, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { IncomingMessage } from 'node:http'
import { requireSession, type SessionState } from './access'

const scheme = Symbol('sessionScheme')
export const BootstrapRoute = () => SetMetadata(scheme, 'bootstrap')
export const PublicAuth = () => SetMetadata(scheme, 'public-auth')
export const CookieSession = () => SetMetadata(scheme, 'cookie')
/** Called by a third party (for example Apple form_post). No origin check, so the handler must not create sessions. */
export const ExternalCallback = () => SetMetadata(scheme, 'external')

export interface AuthenticatedRequest extends IncomingMessage {
  session: SessionState
  refreshToken: string
}

// Implementations must check proof, expiry and current account state on each request.
export abstract class SessionVerifier {
  abstract readonly origin: string
  abstract readonly refreshCookie: string
  abstract bearer(token: string): Promise<SessionState | null>
  abstract refresh(cookie: string, csrf: string): Promise<SessionState | null>
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional() private readonly verifier?: SessionVerifier
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const mode = this.reflector.get<string>(scheme, context.getHandler())
    if (mode === 'bootstrap' || mode === 'external') return true
    if (!this.verifier) throw new UnauthorizedException()
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const headers = request.headers
    if (mode === 'public-auth') {
      if (!this.verifier.origin || headers.origin !== this.verifier.origin) throw new ForbiddenException()
      return true
    }
    if (mode === 'cookie') {
      const csrf = headers['x-csrf-token']
      if (!this.verifier.origin || headers.origin !== this.verifier.origin ||
        typeof csrf !== 'string' || !csrf.trim()) throw new ForbiddenException()
      const prefix = this.verifier.refreshCookie + '='
      const matches = (headers.cookie ?? '').split(';').map(x => x.trim()).filter(x => x.startsWith(prefix))
      const token = matches[0]?.slice(prefix.length)
      if (matches.length !== 1 || !token) throw new UnauthorizedException()
      request.refreshToken = token
      request.session = requireSession(await this.verifier.refresh(token, csrf))
    } else {
      const token = /^Bearer ([^\s,]+)$/i.exec(headers.authorization ?? '')?.[1]
      if (!token) throw new UnauthorizedException()
      request.session = requireSession(await this.verifier.bearer(token))
    }
    return true
  }
}
