import { ArgumentsHost, Catch, ExceptionFilter, HttpException,
  INestApplication, ValidationPipe } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { IsString, Length, Matches } from 'class-validator'
import { randomUUID } from 'node:crypto'
import type { ServerResponse } from 'node:http'
import type { NestExpressApplication } from '@nestjs/platform-express'
import type { components } from '@rk/contracts'

export class DisplayNameDto {
  @Transform(({value}: {value:unknown}) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 100)
  @Matches(/^[^\x00-\x1F\x7F]+$/u)
  displayName!: string
}

/** Error with a stable machine-readable code. The message is shown to users, keep it short (max 120 chars). */
export class AppError extends HttpException {
  readonly code: string
  constructor(status: number, code: string, message: string) {
    super(message, status)
    this.code = code
  }
}

/** 429 with a Retry-After hint (seconds) so clients can tell users how long to wait. */
export class RateLimited extends HttpException {
  readonly retryAfter: number
  constructor(retryAfter: number) {
    super('Coba lagi nanti.', 429)
    this.retryAfter = Math.min(3600, Math.max(1, Math.ceil(retryAfter)))
  }
}

const errors: Record<number, [string, string]> = {
  400: ['BAD_REQUEST', 'Periksa bentuk permintaan.'],
  401: ['INVALID_SESSION', 'Silakan masuk kembali.'],
  403: ['NOT_ALLOWED', 'Tindakan tidak diizinkan.'],
  404: ['NOT_FOUND', 'Konten ini tidak tersedia.'],
  409: ['CONFLICT', 'Data telah berubah. Muat ulang dan coba lagi.'],
  413: ['FILE_TOO_LARGE', 'Ukuran berkas terlalu besar.'],
  415: ['UNSUPPORTED_MEDIA', 'Format berkas tidak didukung.'],
  422: ['INVALID_INPUT', 'Periksa isian.'],
  429: ['RATE_LIMITED', 'Coba lagi nanti.'],
  503: ['SERVICE_UNAVAILABLE', 'Layanan sementara tidak tersedia.']
}

@Catch()
class SafeErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<ServerResponse>()
    const status = error instanceof HttpException ? error.getStatus() : 500
    const known = errors[status] ?? ['INTERNAL_ERROR', 'Permintaan tidak dapat diproses.']
    const [code, message] = error instanceof AppError ? [error.code, error.message] : known
    const body: components['schemas']['Error'] = {code, message, requestId:randomUUID()}
    res.statusCode = status
    res.setHeader('Cache-Control', 'no-store')
    if (error instanceof RateLimited) res.setHeader('Retry-After', String(error.retryAfter))
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(body))
  }
}

export function configureHttp(app: INestApplication) {
  app.setGlobalPrefix('api/v1')
  const expressApp=app as NestExpressApplication
  // A shared entry can carry 32 KiB of hex-encoded ciphertext and 100 recipient envelopes.
  expressApp.useBodyParser('json',{limit:'160kb'})
  app.use((_request:unknown, res:ServerResponse, next:()=>void) => {
    res.setHeader('Cache-Control','no-store')
    next()
  })
  app.useGlobalFilters(new SafeErrorFilter())
  app.useGlobalPipes(new ValidationPipe({
    whitelist:true, forbidNonWhitelisted:true, forbidUnknownValues:true, transform:true,
    validationError:{target:false, value:false}
  }))
}
