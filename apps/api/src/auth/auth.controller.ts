import { BadRequestException, Body, Controller, HttpCode, Post,
  Req, Res, UnauthorizedException } from '@nestjs/common'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { randomInt } from 'node:crypto'
import { DataSource } from 'typeorm'
import type { components } from '@rk/contracts'
import { CookieSession, PublicAuth, type AuthenticatedRequest } from '../access.guard'
import { AppError } from '../http'
import { RateLimiter } from './rate-limit'
import { LoginDto, RecoveryDto, RegisterDto, ResendDto, ResetDto, VerifyDto } from './dto'
import { VerificationMail } from './mail'
import { hashPassword, matchesPassword } from './password'
import { deviceLabel, fingerprint, opaque, Sessions } from './sessions'

@Controller('auth')
export class AuthController {
  constructor(private readonly db:DataSource, private readonly sessions:Sessions,
    private readonly mail:VerificationMail, private readonly limiter:RateLimiter) {}

  private limit(req:IncomingMessage,email:string,action:string) { this.limiter.check(req,email,action) }

  private async request(email:string, key:string, nickname:string|null, digest:string|null) {
    const code = randomInt(1_000_000).toString().padStart(6,'0')
    const [result]:{send:boolean}[] = await this.db.query('SELECT rk.auth_request($1,$2,$3,$4,$5) AS send',
      [email,nickname,digest,fingerprint(key),this.sessions.mac('email-otp',email,key,code)])
    if (result.send) void this.mail.deliver(email,code)
  }

  @Post('register') @PublicAuth() @HttpCode(202)
  async register(@Req() req:IncomingMessage, @Body() dto:RegisterDto): Promise<components['schemas']['PendingVerification']> {
    this.limit(req,dto.email,'send')
    if (dto.confirmPassword !== dto.password) throw new BadRequestException()
    const verificationKey = opaque()
    await this.request(dto.email,verificationKey,dto.displayName,await hashPassword(dto.password))
    return {verificationKey}
  }

  @Post('resend') @PublicAuth() @HttpCode(202)
  async resend(@Req() req:IncomingMessage, @Body() dto:ResendDto) {
    this.limit(req,dto.email,'send')
    await this.request(dto.email,dto.verificationKey,null,null)
    return {message:'Permintaan diterima'}
  }

  @Post('verify') @PublicAuth() @HttpCode(200)
  verify(@Req() req:IncomingMessage, @Body() dto:VerifyDto, @Res({passthrough:true}) res:ServerResponse) {
    this.limit(req,dto.email,'verify')
    return this.sessions.start(dto.email,null,fingerprint(dto.verificationKey),
      this.sessions.mac('email-otp',dto.email,dto.verificationKey,dto.code),res,deviceLabel(req.headers['user-agent']))
  }

  @Post('login') @PublicAuth() @HttpCode(200)
  async login(@Req() req:IncomingMessage, @Body() dto:LoginDto, @Res({passthrough:true}) res:ServerResponse) {
    this.limit(req,dto.email,'login')
    const [row]:{digest:string|null}[] = await this.db.query('SELECT rk.auth_password($1) AS digest',[dto.email])
    if (!await matchesPassword(dto.password,row.digest)) throw new UnauthorizedException()
    return this.sessions.start(dto.email,row.digest,null,null,res,deviceLabel(req.headers['user-agent']))
  }

  /** Same answer whether or not the address exists. The email is sent after the response is decided. */
  @Post('recovery') @PublicAuth() @HttpCode(202)
  async recovery(@Req() req:IncomingMessage, @Body() dto:RecoveryDto) {
    this.limit(req,dto.email,'recovery')
    const token = opaque()
    const [row]:{send:boolean}[] = await this.db.query('SELECT rk.reset_request($1,$2) AS send',[dto.email,fingerprint(token)])
    if (row.send) void this.mail.deliverReset(dto.email,this.sessions.web+'/reset#token='+token)
    return {message:'Permintaan diterima'}
  }

  /** One-time token. Changes the password, revokes every session and signs nobody in. */
  @Post('reset') @PublicAuth() @HttpCode(204)
  async reset(@Req() req:IncomingMessage, @Body() dto:ResetDto) {
    this.limit(req,dto.token,'reset')
    if (dto.confirmPassword !== dto.password) throw new BadRequestException()
    const digest = await hashPassword(dto.password)
    const [row]:{ok:boolean}[] = await this.db.query('SELECT rk.reset_consume($1,$2) AS ok',[fingerprint(dto.token),digest])
    if (!row.ok) throw new AppError(400,'INVALID_TOKEN','Tautan pemulihan tidak berlaku. Minta tautan baru.')
  }

  @Post('refresh') @CookieSession() @HttpCode(200)
  refresh(@Req() req:AuthenticatedRequest, @Res({passthrough:true}) res:ServerResponse) {
    return this.sessions.rotate(req,res)
  }

  @Post('logout') @CookieSession() @HttpCode(204)
  logout(@Req() req:AuthenticatedRequest, @Res({passthrough:true}) res:ServerResponse) {
    return this.sessions.logout(req,res)
  }
}
