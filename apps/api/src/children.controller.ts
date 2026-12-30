import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode,
  NotFoundException, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, UnauthorizedException,
  UnprocessableEntityException } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { Equals, IsDateString, IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength, ValidateIf } from 'class-validator'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { randomInt } from 'node:crypto'
import { DataSource } from 'typeorm'
import type { components } from '@rk/contracts'
import { PublicAuth, type AuthenticatedRequest as Request } from './access.guard'
import { SpacesDto } from './auth/dto'
import { hashPassword, matchesPassword } from './auth/password'
import { RateLimiter } from './auth/rate-limit'
import { VerificationMail } from './auth/mail'
import { deviceLabel, fingerprint, opaque, Sessions } from './auth/sessions'
import { AppError, DisplayNameDto, RateLimited } from './http'

type S = components['schemas']
type DtoPostSpacesSpaceIdChildrenDto = S['PostSpacesSpaceIdChildrenDto']
type DtoPutSpacesSpaceIdChildrenChildIdDto = S['PutSpacesSpaceIdChildrenChildIdDto']
type DtoPostSpacesSpaceIdChildrenChildIdAccountDto = S['PostSpacesSpaceIdChildrenChildIdAccountDto']
type DtoPutSpacesSpaceIdChildrenChildIdAccountPinDto = S['PutSpacesSpaceIdChildrenChildIdAccountPinDto']
type DtoPutSpacesSpaceIdChildrenChildIdGuardiansMemberIdDto = S['PutSpacesSpaceIdChildrenChildIdGuardiansMemberIdDto']
type DtoPostMeConversionDto = S['PostMeConversionDto']
type DtoPostMeConversionVerifyDto = S['PostMeConversionVerifyDto']
type DtoPutSpacesSpaceIdChildrenChildIdConversionDto = S['PutSpacesSpaceIdChildrenChildIdConversionDto']
type DtoPostAuthChildDto = S['PostAuthChildDto']
type DtoPutMePinDto = S['PutMePinDto']
const username = () => Transform(({value}:{value:unknown}) => typeof value === 'string' ? value.trim().toLowerCase() : value)
const NAME = /^[a-z0-9][a-z0-9._-]{2,29}$/i
const PIN = /^[0-9]{6,12}$/

/** PIN yang paling mudah ditebak ditolak. Hanya hash scrypt yang pernah disimpan. */
export function weakPin(pin:string) {
  if (/^(\d)\1+$/.test(pin)) return true
  const steps = [...pin].map((c,i,all) => i ? Number(c)-Number(all[i-1]) : 0).slice(1)
  return steps.every(s => s===1) || steps.every(s => s===-1) || steps.every(s => s===0)
}
function strong(pin:string) {
  if (weakPin(pin)) throw new AppError(422,'PIN_TOO_WEAK','PIN terlalu mudah ditebak. Pilih angka yang tidak berurutan atau berulang.')
}

class CreateChild extends DisplayNameDto implements DtoPostSpacesSpaceIdChildrenDto {
  @IsOptional() @IsDateString({strict:true}) @Matches(/^\d{4}-\d{2}-\d{2}$/) bornOn?:string
  @IsOptional() @IsIn(['child','teen','adult','senior']) layout?:'child'|'teen'|'adult'|'senior'
}
class UpdateChild implements DtoPutSpacesSpaceIdChildrenChildIdDto {
  @IsOptional() @Transform(({value}:{value:unknown}) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1,100) @Matches(/^[^\x00-\x1F\x7F]+$/u) displayName?:string
  @IsOptional() @IsDateString({strict:true}) @Matches(/^\d{4}-\d{2}-\d{2}$/) bornOn?:string
  @IsOptional() @IsIn(['child','teen','adult','senior']) layout?:'child'|'teen'|'adult'|'senior'
}
class ActivateChild implements DtoPostSpacesSpaceIdChildrenChildIdAccountDto {
  @username() @IsString() @Matches(NAME) username!:string
  @IsString() @Matches(PIN) pin!:string
}
class ResetPin implements DtoPutSpacesSpaceIdChildrenChildIdAccountPinDto {
  @IsString() @Matches(PIN) pin!:string
}
class Guardian implements DtoPutSpacesSpaceIdChildrenChildIdGuardiansMemberIdDto {
  @IsIn(['request','approve','declare']) step!:'request'|'approve'|'declare'
  @ValidateIf((_,value)=>value!==undefined) @Equals(true) responsibility?:true
  @Equals(true) confirmed!:true
  @ValidateIf((_,value)=>value!==undefined) @Equals(false) setsAge?:false
}
class ChildLogin implements DtoPostAuthChildDto {
  @username() @IsString() @Matches(NAME) username!:string
  @IsString() @Matches(PIN) pin!:string
}
class ChangePin implements DtoPutMePinDto {
  @IsString() @Matches(PIN) currentPin!:string
  @IsString() @Matches(PIN) newPin!:string
}

const mailOf = () => Transform(({value}:{value:unknown}) => typeof value === 'string' ? value.trim().toLowerCase() : value)
class Convert implements DtoPostMeConversionDto {
  @mailOf() @IsEmail({allow_utf8_local_part:false}) @MaxLength(254) email!:string
  @IsString() @Length(15,128) password!:string
  @IsString() @Length(15,128) confirmPassword!:string
  @IsString() @Matches(PIN) pin!:string
}
class ConvertVerify implements DtoPostMeConversionVerifyDto {
  @mailOf() @IsEmail({allow_utf8_local_part:false}) @MaxLength(254) email!:string
  @Matches(/^[a-f0-9]{64}$/) verificationKey!:string
  @Matches(/^[0-9]{6}$/) code!:string
}
class DecideConversion implements DtoPutSpacesSpaceIdChildrenChildIdConversionDto {
  @IsIn(['approve','reject']) decision!:'approve'|'reject'
}

const family = 'spaces/:spaceId/children'
const one = family + '/:childId'
const Fid = () => Param('spaceId',ParseUUIDPipe)
const Cid = () => Param('childId',ParseUUIDPipe)

function check(result:{error?:string}) {
  switch(result.error) {
    case undefined: return
    case 'session': throw new UnauthorizedException()
    case 'missing': throw new NotFoundException()
    case 'denied': throw new ForbiddenException()
    case 'reauth': throw new AppError(403,'REAUTH_REQUIRED','Verifikasi ulang untuk melanjutkan.')
    case 'blocked': throw new AppError(403,'CONVERSION_BLOCKED','Akun mandiri belum tersedia. Menunggu pembuktian identitas yang tidak dapat dipalsukan wali.')
    case 'conflict': throw new ConflictException()
    case 'taken': throw new AppError(409,'USERNAME_TAKEN','Username ini sudah dipakai. Pilih yang lain.')
    default: throw new UnprocessableEntityException()
  }
}

@Controller()
export class ChildController {
  constructor(private readonly db:DataSource,private readonly sessions:Sessions,private readonly limiter:RateLimiter,
    private readonly mail:VerificationMail) {}

  private async run<K extends keyof S>(req:Request,op:string,fid:string,target?:string,data:object={}):Promise<S[K]> {
    this.limiter.check(req,req.session.profileId,'child-'+op,op==='detail'?120:20,600)
    const [{result}]:{result:S[K]&{error?:string}}[] = await this.db.query('SELECT rk.child_action($1,$2,$3,$4,$5) AS result',
      [req.session.sessionId,op,fid,target??null,JSON.stringify(data)])
    check(result)
    return result
  }

  @Post(family) @HttpCode(201)
  create(@Req() req:Request,@Fid() id:string,@Body() body:CreateChild) {
    return this.run<'ChildProfile'>(req,'create',id,undefined,body)
  }

  @Get(family)
  async list(@Req() req:Request,@Fid() id:string,@Query() q:SpacesDto):Promise<S['ChildProfilePage']> {
    this.limiter.check(req,req.session.profileId,'child-list',120,600)
    const {sessionId}=req.session
    const {sort,cursor,limit}=q
    const mac=(item:string)=>this.sessions.mac('child-page',sessionId,id,sort,item)
    const anchor=cursor?.split('.')[0]
    if(cursor && (!anchor || cursor!==anchor+'.'+mac(anchor))) throw new BadRequestException()
    const order=sort==='createdAt:asc'?'ASC':'DESC'
    const rows:{item:S['ChildProfile']&{error?:string}}[]=await this.db.query(`
      WITH visible AS (SELECT item,row_number() OVER(ORDER BY created ${order},item->>'id' ${order}) n FROM rk.child_list($1,$2))
      SELECT item FROM visible WHERE item?'error' OR $3::text IS NULL OR n>=(SELECT n FROM visible WHERE item->>'id'=$3)
      ORDER BY n LIMIT $4`,[sessionId,id,anchor??null,limit+2])
    if(rows.length) check(rows[0].item)
    if(anchor && rows.shift()?.item.id!==anchor) throw new NotFoundException()
    const items=rows.slice(0,limit).map(r=>r.item)
    const last=items.at(-1)
    return {items,...(last && rows.length>limit?{nextCursor:last.id+'.'+mac(last.id)}:{})}
  }

  @Get(one)
  detail(@Req() req:Request,@Fid() id:string,@Cid() cid:string){ return this.run<'ChildProfile'>(req,'detail',id,cid) }

  @Put(one)
  update(@Req() req:Request,@Fid() id:string,@Cid() cid:string,@Body() body:UpdateChild) {
    if (body.displayName===undefined && body.bornOn===undefined && body.layout===undefined) throw new BadRequestException()
    return this.run<'ChildProfile'>(req,'update',id,cid,body)
  }

  @Post(one+'/account') @HttpCode(201)
  async activate(@Req() req:Request,@Fid() id:string,@Cid() cid:string,@Body() body:ActivateChild) {
    strong(body.pin)
    return this.run<'ChildProfile'>(req,'activate',id,cid,{username:body.username,digest:await hashPassword(body.pin)})
  }

  @Delete(one+'/account') @HttpCode(204)
  async disable(@Req() req:Request,@Fid() id:string,@Cid() cid:string){ await this.run(req,'disable',id,cid) }

  @Put(one+'/account/pin')
  async reset(@Req() req:Request,@Fid() id:string,@Cid() cid:string,@Body() body:ResetPin) {
    strong(body.pin)
    return this.run<'ChildProfile'>(req,'resetPin',id,cid,{digest:await hashPassword(body.pin)})
  }

  @Put(one+'/guardians/:memberId') @HttpCode(204)
  async verify(@Req() req:Request,@Fid() id:string,@Cid() cid:string,@Param('memberId',ParseUUIDPipe) member:string,@Body() body:Guardian) {
    // Pernyataan tanggung jawab hanya untuk wali deklaratif dan wajib di sana (D-39).
    if ((body.step==='declare') !== (body.responsibility===true)) throw new BadRequestException()
    const op=body.step==='approve'?'approveGuard':body.step==='declare'?'declare':'guard'
    await this.run(req,op,id,cid,{guardianId:member,confirmed:body.confirmed,setsAge:false,...(body.responsibility?{responsibility:true}:{})})
  }

  @Delete(one+'/guardians/:memberId') @HttpCode(204)
  async end(@Req() req:Request,@Fid() id:string,@Cid() cid:string,@Param('memberId',ParseUUIDPipe) member:string) {
    await this.run(req,'unguard',id,cid,{guardianId:member})
  }

  /** Masuk akun anak. Jawaban gagal selalu sama. Pembatas laju per alamat dan per username, kunci permanen di PostgreSQL. */
  @Post('auth/child') @PublicAuth() @HttpCode(200)
  async login(@Req() req:IncomingMessage,@Body() dto:ChildLogin,@Res({passthrough:true}) res:ServerResponse) {
    this.limiter.check(req,dto.username,'child-login',8,40)
    const [row]:{digest:string|null}[] = await this.db.query('SELECT rk.pin_secret($1) AS digest',[dto.username])
    // Hash dihitung walau akun tidak ada, terkunci atau tanpa wali, supaya waktu respons tidak membedakan.
    const ok = await matchesPassword(dto.pin,row.digest)
    if (!ok || !row.digest) {
      await this.db.query('SELECT rk.pin_failed($1)',[dto.username])
      throw new UnauthorizedException()
    }
    return this.sessions.startPin(dto.username,row.digest,res,deviceLabel(req.headers['user-agent']))
  }

  @Put('me/pin') @HttpCode(204)
  async change(@Req() req:Request,@Body() dto:ChangePin) {
    this.limiter.check(req,req.session.profileId,'pin-change',5,30)
    if (dto.currentPin===dto.newPin) throw new AppError(422,'PIN_UNCHANGED','PIN baru harus berbeda dari PIN saat ini.')
    strong(dto.newPin)
    const [self]:{digest:string,uname:string,locked:boolean}[] = await this.db.query('SELECT * FROM rk.pin_self($1)',[req.session.sessionId])
    if (!self) throw new ForbiddenException()
    if (self.locked) throw new RateLimited(900)
    if (!await matchesPassword(dto.currentPin,self.digest)) {
      await this.db.query('SELECT rk.pin_failed($1)',[self.uname])
      throw new AppError(403,'PIN_INVALID','PIN saat ini salah.')
    }
    const [{r}]:{r:string}[] = await this.db.query('SELECT rk.pin_change($1,$2,$3) AS r',
      [req.session.sessionId,self.digest,await hashPassword(dto.newPin)])
    if (r==='stale') throw new ConflictException()
    if (r!=='ok') throw new UnprocessableEntityException()
  }

  @Put(one+'/conversion')
  decide(@Req() req:Request,@Fid() id:string,@Cid() cid:string,@Body() body:DecideConversion) {
    return this.run<'ChildProfile'>(req,'decideConversion',id,cid,body)
  }

  /** Akun kelolaan menjadi mandiri (D-36). PIN diverifikasi ulang, email dibuktikan dengan kode. Tidak ada penggabungan akun. */
  @Post('me/conversion') @HttpCode(202)
  async convert(@Req() req:Request,@Body() dto:Convert):Promise<S['PendingVerification']> {
    this.limiter.check(req,req.session.profileId,'conversion',5,20)
    if (dto.password!==dto.confirmPassword) throw new BadRequestException()
    const [self]:{digest:string,uname:string,locked:boolean}[] = await this.db.query('SELECT * FROM rk.pin_self($1)',[req.session.sessionId])
    if (!self) throw new ForbiddenException()
    if (self.locked) throw new RateLimited(900)
    if (!await matchesPassword(dto.pin,self.digest)) {
      await this.db.query('SELECT rk.pin_failed($1)',[self.uname])
      throw new AppError(403,'PIN_INVALID','PIN saat ini salah.')
    }
    const verificationKey=opaque()
    const code=String(randomInt(1_000_000)).padStart(6,'0')
    const [{r}]:{r:string}[] = await this.db.query('SELECT rk.conversion_request($1,$2,$3,$4,$5,$6) AS r',
      [req.session.sessionId,dto.email,await hashPassword(dto.password),fingerprint(verificationKey),
        this.sessions.mac('conversion-otp',dto.email,verificationKey,code),self.digest])
    if (r==='blocked') throw new AppError(403,'CONVERSION_BLOCKED','Akun mandiri belum tersedia. Menunggu pembuktian identitas yang tidak dapat dipalsukan wali.')
    if (r==='age') throw new AppError(422,'CONVERSION_AGE','Akun mandiri tersedia mulai usia 13 tahun dengan tanggal lahir yang diketahui.')
    if (r==='pin') throw new ConflictException()
    if (r==='denied') throw new ForbiddenException()
    // Alamat yang sudah terdaftar dijawab sama seperti yang berhasil dan tidak dikirimi apa pun.
    if (r==='send') void this.mail.deliver(dto.email,code)
    return {verificationKey}
  }

  @Post('me/conversion/verify') @HttpCode(200)
  async finish(@Req() req:Request,@Body() dto:ConvertVerify,@Res({passthrough:true}) res:ServerResponse):Promise<S['ConversionResult']> {
    this.limiter.check(req,req.session.profileId,'conversion-verify',10,30)
    const [{r}]:{r:string}[] = await this.db.query('SELECT rk.conversion_verify($1,$2,$3,$4) AS r',
      [req.session.sessionId,dto.email,fingerprint(dto.verificationKey),
        this.sessions.mac('conversion-otp',dto.email,dto.verificationKey,dto.code)])
    if (r==='blocked') throw new AppError(403,'CONVERSION_BLOCKED','Akun mandiri belum tersedia. Menunggu pembuktian identitas yang tidak dapat dipalsukan wali.')
    if (r==='taken') throw new ConflictException()
    if (r==='awaiting') return {status:'awaitingGuardian'}
    if (r!=='completed') throw new AppError(400,'INVALID_CODE','Kode tidak berlaku. Minta kode baru.')
    // Semua sesi akun ini berakhir. Masuk lagi dengan email dan kata sandi.
    this.sessions.clearCookies(res)
    return {status:'completed'}
  }
}
