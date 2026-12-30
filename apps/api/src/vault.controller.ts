import {Injectable,BadRequestException,Body,Controller,Delete,Post,HttpCode,Req,ForbiddenException,ConflictException} from '@nestjs/common'
import {IsIn,IsInt,IsUUID,Matches,Min,ValidateIf,validateSync} from 'class-validator'
import {createPublicKey,verify} from 'node:crypto'
import {DataSource} from 'typeorm'
import type {components} from '@rk/contracts'
import type {AuthenticatedRequest as Request} from './access.guard'
import {RateLimiter} from './auth/rate-limit'

type Schema=components['schemas']
type Purpose=Schema['VaultPurpose']['purpose']
type Status=Schema['VaultStatus']
const optional=ValidateIf((_,value)=>value!==undefined)
class Challenge {
  @IsIn(['create','open','rotate','check']) purpose!:Purpose
}
export class Proof {
  @IsUUID('4') challenge!:string
  @IsInt() @Min(0) wrapVersion!:number
  @Matches(/^[a-f0-9]{128}$/) signature!:string
  @optional @Matches(/^04[a-f0-9]{128}$/) publicKey?:string
  @optional @Matches(/^[a-f0-9]{32}$/) salt?:string
  @optional @Matches(/^[a-f0-9]{184}$/) pass?:string
  @optional @Matches(/^[a-f0-9]{184}$/) recovery?:string
}

@Injectable()
export class VaultAuthorization {
  constructor(protected db:DataSource,protected limits:RateLimiter) {}
  protected async gate(req:Request,op:string,data:object={}) {
    const [{result}]=await this.db.query('SELECT rk.vault_gate($1,$2,$3) result',
      [req.session.sessionId,op,JSON.stringify(data)])
    if(result.error==='conflict') throw new ConflictException()
    if(result.error) throw new ForbiddenException()
    return result
  }

  async authorizeContent(req:Request,binding:unknown) {
    const header=req.headers['x-vault-proof']
    if(typeof header!=='string')throw new ForbiddenException()
    let data:unknown
    try { data=JSON.parse(header) } catch { throw new BadRequestException() }
    if(!data||typeof data!=='object'||Array.isArray(data)||
      Object.keys(data).some(key=>!['challenge','signature','wrapVersion'].includes(key)))
      throw new BadRequestException()
    const proof=Object.assign(new Proof(),data)
    if(validateSync(proof).length)throw new BadRequestException()
    await this.authorize(req,proof,'check',binding,false)
    return JSON.stringify(proof)
  }

  async authorize(req:Request,body:Proof,purpose:Purpose,binding:unknown=null,consume=true) {
    const {sessionId,profileId}=req.session
    this.limits.check(req,profileId,'vault-'+purpose,purpose==='check'?60:10,300)
    const {challenge,wrapVersion,signature,publicKey,salt,pass,recovery}=body
    const writing=purpose==='create'||purpose==='rotate'
    if(writing?(!salt||!pass):!!(salt||pass||recovery)) throw new BadRequestException()
    if((purpose==='create')!==!!publicKey) throw new BadRequestException()
    const state:Status=await this.gate(req,'read',{challenge,purpose})
    if(state.wrapVersion!==wrapVersion) throw new ForbiddenException()
    if(purpose==='create'&&state.publicKey) throw new ConflictException()
    const point=state.publicKey??publicKey
    if(!point) throw new ForbiddenException()
    const message=JSON.stringify(['rk-vault-v1',challenge,sessionId,profileId,purpose,state.keyVersion,
      wrapVersion,state.expiresAt,publicKey??null,salt??null,pass??null,recovery??null,binding])
    let valid=false
    try {
      const raw=Buffer.from(point,'hex')
      const key=createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',
        x:raw.subarray(1,33).toString('base64url'),y:raw.subarray(33).toString('base64url')}})
      valid=verify('sha256',Buffer.from(message),{key,dsaEncoding:'ieee-p1363'},Buffer.from(signature,'hex'))
    } catch { throw new ForbiddenException() }
    if(!valid) throw new ForbiddenException()
    if(consume) await this.gate(req,purpose,{challenge,wrapVersion,publicKey,salt,pass,recovery})
  }
}

@Controller('me/vault')
export class VaultController extends VaultAuthorization {
  constructor(db:DataSource,limits:RateLimiter){super(db,limits)}
  @Post() @HttpCode(200)
  async status(@Req() req:Request,@Body() body:Challenge):Promise<Status> {
    this.limits.check(req,req.session.profileId,'vault-status',60,600)
    return this.gate(req,'challenge',{purpose:body.purpose})
  }

  @Delete() @HttpCode(204)
  async lock(@Req() req:Request,@Body() body:unknown) {
    if(body!==undefined && (!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length))
      throw new BadRequestException()
    await this.gate(req,'lock')
  }

  @Post('create')
  async create(@Req() req:Request,@Body() body:Proof):Promise<Schema['VaultCreated']> {
    await this.authorize(req,body,'create')
    return {created:true}
  }

  @Post('open') @HttpCode(200)
  async unlock(@Req() req:Request,@Body() body:Proof):Promise<Schema['VaultOpen']> {
    const purpose=body.pass?'rotate':'open'
    await this.authorize(req,body,purpose)
    return {open:purpose==='open'}
  }

  @Post('check') @HttpCode(200)
  async check(@Req() req:Request,@Body() body:Proof):Promise<Schema['VaultOpen']> {
    await this.authorize(req,body,'check')
    return {open:true}
  }

}
