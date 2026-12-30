import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode,
  NotFoundException, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, UnauthorizedException,
  UnprocessableEntityException } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { IsIn, IsString, IsUUID, Length, Matches, MaxLength, ValidateIf } from 'class-validator'
import { randomUUID } from 'node:crypto'
import type { ServerResponse } from 'node:http'
import { DataSource } from 'typeorm'
import type { components } from '@rk/contracts'
import type { AuthenticatedRequest as Request } from './access.guard'
import { SpacesDto } from './auth/dto'
import { fingerprint, Sessions } from './auth/sessions'
import { RateLimiter } from './auth/rate-limit'
import { AppError } from './http'

type S = components['schemas']
type UpdateFamily=S['PutSpacesSpaceIdDto']
class Edit implements UpdateFamily {
  @Transform(({value})=>typeof value==='string'?value.trim():value)
  @IsString() @Length(1,120) @Matches(/^[^\x00-\x1F\x7F]+$/u) label!:string
  @IsString() @Length(1,64) @Matches(/^[a-zA-Z0-9_+/-]+$/) zone!:string
  @ValidateIf((_,value)=>value!==undefined) @IsIn(['home','heart','sun','leaf']) emblem?:S['SpaceDetail']['emblem']
}
class Create extends Edit { @IsIn(['core','extended']) kind!:'core'|'extended' }
class Token { @Matches(/^[a-f0-9]{64}$/) token!:string }
class Role { @IsIn(['member','admin']) role!:'member'|'admin' }
class Review { @IsIn(['approved','rejected']) decision!:'approved'|'rejected' }
class Transfer { @IsUUID() successorId!:string }
class Answer { @IsIn(['cancelled','accepted','rejected']) decision!:'cancelled'|'accepted'|'rejected' }
class Draft {
  @IsString() @MaxLength(10000) @Matches(/^[^\x00]*$/) content!:string
  @ValidateIf((_,value)=>value!==undefined) @IsUUID() revision?:string
}
const family='spaces/:spaceId'
const member=family+'/members/:memberId'
const draft=family+'/drafts/:draftKey'
const Fid=()=>Param('spaceId',ParseUUIDPipe)
const Mid=()=>Param('memberId',ParseUUIDPipe)

function check(result:{error?:string}) {
  switch(result.error) {
    case undefined: return
    case 'session': throw new UnauthorizedException()
    case 'missing': throw new NotFoundException()
    case 'denied': throw new ForbiddenException()
    case 'owner': throw new AppError(409,'OWNER_REQUIRED','Alihkan kepemilikan keluarga dahulu.')
    case 'reauth': throw new AppError(403,'REAUTH_REQUIRED','Verifikasi ulang untuk melanjutkan.')
    case 'conflict': throw new ConflictException()
    default: throw new UnprocessableEntityException()
  }
}

@Controller()
export class FamilyController {
  constructor(private readonly db:DataSource,private readonly sessions:Sessions,private readonly limiter:RateLimiter) {}

  private async run<K extends keyof S>(req:Request,op:string,fid?:string,target?:string,data:object={}):Promise<S[K]> {
    if (!['detail','member','draftRead'].includes(op))
      this.limiter.check(req,req.session.profileId,'family-'+op,op==='join'?10:op==='draftWrite'?120:30,600)
    const draft=(op==='draftRead'||op==='draftWrite')&&'key' in data&&data.key==='agenda'
    const fn=draft?'rk.agenda_action':'rk.family_action'
    const [{result}]=await this.db.query(`SELECT ${fn}($1,$2,$3,$4,$5) AS result`,
      [req.session.sessionId,op,fid??null,target??null,JSON.stringify(data)])
    check(result)
    // Reproduce only for managers. PostgreSQL holds just the fingerprint.
    if (result.invitation) result.invitation.token=this.sessions.mac('family-qr',result.id,result.invitation.id)
    return result
  }

  private async page(req:Request,op:string,q:SpacesDto,fid='') {
    const {sessionId}=req.session
    const {sort,cursor,limit}=q
    const mac=(id:string)=>this.sessions.mac('family-page',sessionId,op,fid,sort,id)
    const anchor=cursor?.split('.')[0]
    if(cursor && (!anchor || cursor!==anchor+'.'+mac(anchor))) throw new BadRequestException()
    const order=sort==='createdAt:asc'?'ASC':'DESC'
    const rows:{item:{id:string,error?:string}}[]=await this.db.query(`
      WITH visible AS (SELECT item,row_number() OVER(ORDER BY created ${order},item->>'id' ${order}) n
        FROM rk.family_list($1,$2,$3))
      SELECT item FROM visible WHERE item?'error' OR $4::text IS NULL OR n>=(SELECT n FROM visible WHERE item->>'id'=$4)
      ORDER BY n LIMIT $5`,[sessionId,op,fid||null,anchor??null,limit+2])
    if(rows.length) check(rows[0].item)
    if(anchor && rows.shift()?.item.id!==anchor) throw new NotFoundException()
    const items=rows.slice(0,limit).map(r=>r.item)
    const last=items.at(-1)
    return {items,...(last && rows.length>limit?{nextCursor:last.id+'.'+mac(last.id)}:{})}
  }

  @Delete('me/account') @HttpCode(202)
  async close(@Req() req:Request,@Res({passthrough:true}) res:ServerResponse) {
    const result=await this.run<'Accepted'>(req,'close')
    this.sessions.clearCookies(res)
    return result
  }
  @Get('me/archived-spaces')
  archives(@Req() req:Request,@Query() query:SpacesDto){ return this.page(req,'archives',query) }

  @Post('spaces')
  create(@Req() req:Request,@Body() body:Create){ return this.run<'SpaceDetail'>(req,'create',undefined,undefined,body) }
  @Get(family)
  detail(@Req() req:Request,@Fid() id:string){ return this.run<'SpaceDetail'>(req,'detail',id) }
  @Put(family)
  update(@Req() req:Request,@Fid() id:string,@Body() body:Edit){ return this.run<'SpaceDetail'>(req,'edit',id,undefined,body) }
  @Delete(family) @HttpCode(204)
  async archive(@Req() req:Request,@Fid() id:string){ await this.run(req,'archive',id) }
  @Post(family+'/restore') @HttpCode(204)
  async restore(@Req() req:Request,@Fid() id:string){ await this.run(req,'restore',id) }
  @Post(family+'/leave') @HttpCode(204)
  async leave(@Req() req:Request,@Fid() id:string){ await this.run(req,'leave',id) }
  @Get(family+'/audit')
  audit(@Req() req:Request,@Fid() id:string,@Query() query:SpacesDto){return this.page(req,'audit',query,id)}
  @Get(family+'/members')
  members(@Req() req:Request,@Fid() id:string,@Query() query:SpacesDto){return this.page(req,'members',query,id)}
  @Get(member)
  person(@Req() req:Request,@Fid() id:string,@Mid() mid:string){return this.run<'FamilyMember'>(req,'member',id,mid)}
  @Delete(member) @HttpCode(204)
  async remove(@Req() req:Request,@Fid() id:string,@Mid() mid:string){await this.run(req,'remove',id,mid)}
  @Put(member+'/role')
  role(@Req() req:Request,@Fid() id:string,@Mid() mid:string,@Body() body:Role) {
    return this.run<'MemberManagementDto'>(req,'role',id,mid,body)
  }
  @Post(family+'/ownership') @HttpCode(200)
  transfer(@Req() req:Request,@Fid() id:string,@Body() body:Transfer){
    return this.run<'OwnershipTransfer'>(req,'transfer',id,body.successorId)
  }
  @Put(family+'/ownership/:transferId')
  answer(@Req() req:Request,@Fid() id:string,@Param('transferId',ParseUUIDPipe) tid:string,@Body() body:Answer){
    return this.run<'OwnershipTransfer'>(req,'answer',id,tid,body)
  }

  @Post(family+'/invites')
  async issue(@Req() req:Request,@Fid() id:string){
    const inviteId=randomUUID()
    const token=this.sessions.mac('family-qr',id.toLowerCase(),inviteId)
    return {...await this.run<'Invite'>(req,'issue',id,inviteId,{hash:fingerprint(token)}),token}
  }
  @Delete(family+'/invites/:inviteId') @HttpCode(204)
  async revoke(@Req() req:Request,@Fid() id:string,@Param('inviteId',ParseUUIDPipe) inviteId:string){
    await this.run(req,'revoke',id,inviteId)
  }
  @Post('invites/preview') @HttpCode(200)
  preview(@Req() req:Request,@Body() body:Token){
    return this.run<'InvitationPreview'>(req,'preview',undefined,undefined,{hash:fingerprint(body.token)})
  }
  @Post('join-requests') @HttpCode(202)
  join(@Req() req:Request,@Body() body:Token){
    return this.run<'JoinRequest'>(req,'join',undefined,undefined,{hash:fingerprint(body.token)})
  }
  @Get('me/join-requests')
  mine(@Req() req:Request,@Query() query:SpacesDto){return this.page(req,'mine',query)}
  @Get(family+'/join-requests')
  requests(@Req() req:Request,@Fid() id:string,@Query() query:SpacesDto){return this.page(req,'requests',query,id)}
  @Put(family+'/join-requests/:requestId/decision')
  decide(@Req() req:Request,@Fid() id:string,@Param('requestId',ParseUUIDPipe) rid:string,@Body() body:Review){
    return this.run<'JoinRequest'>(req,'decide',id,rid,body)
  }

  @Get(draft)
  read(@Req() req:Request,@Fid() id:string,@Param('draftKey') key:string) {
    if(!/^[a-z][a-z0-9-]{0,63}$/.test(key)) throw new BadRequestException()
    return this.run<'Draft'>(req,'draftRead',id,undefined,{key})
  }
  @Put(draft)
  save(@Req() req:Request,@Fid() id:string,@Param('draftKey') key:string,@Body() body:Draft){
    if(!/^[a-z][a-z0-9-]{0,63}$/.test(key)) throw new BadRequestException()
    return this.run<'Draft'>(req,'draftWrite',id,undefined,{key,...body})
  }
}
