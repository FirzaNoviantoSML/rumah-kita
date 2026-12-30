import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException,
  Get, Headers, HttpCode, Injectable, Logger, NotFoundException, Param, ParseUUIDPipe, Post, Put,
  Query, Req, UnauthorizedException, UnprocessableEntityException,
  type OnApplicationBootstrap,type OnModuleDestroy } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsUUID,
  Length, Matches, Max, Min, ValidateIf } from 'class-validator'
import { DataSource } from 'typeorm'
import type { AuthenticatedRequest as Request } from './access.guard'
import { RateLimiter } from './auth/rate-limit'

const date = /^(?!0000)\d{4}-\d{2}-\d{2}$/
const localTime = /^(?!0000)\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/
const optional = ValidateIf((_, value) => value !== undefined)
const categories = ['event','special'] as const
const dateTimeOptions = {strict:true,strictSeparator:true}
const spaceParam = () => Param('spaceId',ParseUUIDPipe)
const entryParam = () => Param('id',ParseUUIDPipe)
const maxRevision = 2147483646

class CalendarRange {
  @optional @Matches(date) @IsDateString(dateTimeOptions) from?:string
  @optional @Matches(date) @IsDateString(dateTimeOptions) to?:string
}

class AgendaInput {
  @Transform(({value})=>typeof value==='string'?value.trim():value)
  @Length(1,120) @Matches(/^[^\x00-\x1F\x7F]+$/) title!:string
  @Length(1,64) @Matches(/^[a-zA-Z0-9_+/-]+$/) zone!:string
  @IsIn(['private','selected','family']) audience!:string
  @IsArray() @ArrayMaxSize(100) @ArrayUnique() @IsUUID(undefined,{each:true}) participantIds!:string[]
  @IsIn(['none','daily','weekly','monthly','yearly']) recurrence!:string
  @optional @Matches(localTime) @IsDateString(dateTimeOptions) startsLocal?:string
  @optional @Matches(localTime) @IsDateString(dateTimeOptions) endsLocal?:string
  @optional @Matches(date) @IsDateString(dateTimeOptions) startsOn?:string
  @optional @Matches(date) @IsDateString(dateTimeOptions) endsOn?:string
  @optional @Matches(date) @IsDateString(dateTimeOptions) repeatUntil?:string
  @optional @IsArray() @ArrayMaxSize(100) @ArrayUnique()
  @Matches(date,{each:true}) @IsDateString(dateTimeOptions,{each:true}) exceptionDates?:string[]
  @optional @IsInt() @Min(0) @Max(43200) remindMinutes?:number
  @optional @IsIn(['birthday','anniversary','other']) specialType?:string
}

class AgendaUpdate extends AgendaInput {
  @IsInt() @Min(1) @Max(maxRevision) revision!:number
}

class Rsvp {
  @IsIn(['yes','no','maybe']) response!:string
}

class InboxQuery {
  @optional @IsIn(['true','false']) unread?:string
}

class Preference {
  @IsIn(categories) category!:string
  @IsBoolean() enabled!:boolean
}

interface Result { error?: string }
interface ReminderCursor {spaceId:string;memberId:string}

@Injectable()
export class AgendaService implements OnApplicationBootstrap,OnModuleDestroy {
  constructor(private readonly db:DataSource, private readonly limits:RateLimiter) {}

  private reminderTimer?:ReturnType<typeof setInterval>
  private cursor:ReminderCursor|null=null
  private ticking=false

  onApplicationBootstrap(){
    this.reminderTimer=setInterval(()=>void this.tick(),60000)
    this.reminderTimer.unref()
  }
  onModuleDestroy(){clearInterval(this.reminderTimer)}

  private async tick(){
    if(this.ticking)return
    this.ticking=true
    try {
      const [{cursor}]:{cursor:ReminderCursor|null}[]=await this.db.query(
        'SELECT rk.agenda_tick($1,$2) AS cursor',[this.cursor?.spaceId??null,this.cursor?.memberId??null])
      this.cursor=cursor
    }catch{
      Logger.warn('Pemeriksaan pengingat agenda akan dicoba lagi.','Agenda')
    }finally{this.ticking=false}
  }

  async run(req:Request,op:string,spaceId:string|null,id:string|null,data:object = {}) {
    if (!['context','read','list'].includes(op))
      this.limits.check(req,req.session.profileId,'agenda-'+op,op==='notifications'?120:60,600)
    const [{result}]:{result:Result}[] = await this.db.query(
      'SELECT rk.agenda_action($1,$2,$3,$4,$5) AS result',
      [req.session.sessionId,op,spaceId,id,JSON.stringify(data)])
    switch (result.error) {
      case undefined: return result
      case 'session': throw new UnauthorizedException()
      case 'missing': throw new NotFoundException()
      case 'denied': throw new ForbiddenException()
      case 'conflict': throw new ConflictException()
      default: throw new UnprocessableEntityException()
    }
  }

  async cancel(req:Request,room:string,id:string,kind:string,version:string) {
    if (!/^[1-9]\d{0,9}$/.test(version)||Number(version)>maxRevision)throw new BadRequestException()
    await this.run(req,'delete',room,id,{kind,revision:Number(version)})
  }
}

@Controller('spaces/:spaceId')
export class AgendaController {
  constructor(private readonly service:AgendaService) {}

  @Get('agenda/context')
  context(@Req() req:Request,@spaceParam() room:string){return this.service.run(req,'context',room,null)}

  @Get('events')
  list(@Req() req:Request,@spaceParam() room:string,@Query() q:CalendarRange) {
    return this.service.run(req,'list',room,null,{...q,kind:'event'})
  }

  @Post('events')
  create(@Req() req:Request,@spaceParam() room:string,@Body() body:AgendaInput) {
    return this.service.run(req,'create',room,null,{...body,kind:'event'})
  }

  @Get('events/:id')
  read(@Req() req:Request,@spaceParam() room:string,@entryParam() id:string) {
    return this.service.run(req,'read',room,id,{kind:'event'})
  }

  @Put('events/:id')
  update(@Req() req:Request,@spaceParam() room:string,@entryParam() id:string,@Body() body:AgendaUpdate) {
    return this.service.run(req,'update',room,id,{...body,kind:'event'})
  }

  @Delete('events/:id') @HttpCode(204)
  async delete(@Req() req:Request,@spaceParam() room:string,@entryParam() id:string,
    @Headers('x-agenda-revision') version:string) {
    await this.service.cancel(req,room,id,'event',version)
  }

  @Put('events/:eventId/rsvp') @HttpCode(204)
  async respond(@Req() req:Request,@spaceParam() room:string,@Param('eventId',ParseUUIDPipe) id:string,@Body() body:Rsvp) {
    await this.service.run(req,'rsvp',room,id,{kind:'event',status:body.response})
  }

  @Get('special-dates')
  specials(@Req() req:Request,@spaceParam() room:string,@Query() q:CalendarRange) {
    return this.service.run(req,'list',room,null,{...q,kind:'special'})
  }

  @Post('special-dates')
  createSpecial(@Req() req:Request,@spaceParam() room:string,@Body() body:AgendaInput) {
    return this.service.run(req,'create',room,null,{...body,kind:'special'})
  }

  @Get('special-dates/:id')
  readSpecial(@Req() req:Request,@spaceParam() room:string,@entryParam() id:string) {
    return this.service.run(req,'read',room,id,{kind:'special'})
  }

  @Put('special-dates/:id')
  updateSpecial(@Req() req:Request,@spaceParam() room:string,@entryParam() id:string,@Body() body:AgendaUpdate) {
    return this.service.run(req,'update',room,id,{...body,kind:'special'})
  }

  @Delete('special-dates/:id') @HttpCode(204)
  async deleteSpecial(@Req() req:Request,@spaceParam() room:string,@entryParam() id:string,
    @Headers('x-agenda-revision') version:string) {
    await this.service.cancel(req,room,id,'special',version)
  }

  @Get('notifications')
  inbox(@Req() req:Request,@spaceParam() room:string,@Query() q:InboxQuery) {
    return this.service.run(req,'notifications',room,null,{unread:q.unread==='true'})
  }

  @Get('notifications/:id/source')
  source(@Req() req:Request,@spaceParam() room:string,@entryParam() id:string) {
    return this.service.run(req,'notification-source',room,id)
  }

  @Put('notifications/:id/read') @HttpCode(204)
  async mark(@Req() req:Request,@spaceParam() room:string,@entryParam() id:string) {
    await this.service.run(req,'notification-read',room,id)
  }

  @Delete('notifications/:id') @HttpCode(204)
  async dismiss(@Req() req:Request,@spaceParam() room:string,@entryParam() id:string) {
    await this.service.run(req,'notification-delete',room,id)
  }
}

@Controller('me/notification-preferences')
export class AgendaPreferencesController {
  constructor(private readonly service:AgendaService) {}

  @Get()
  get(@Req() req:Request){return this.service.run(req,'preferences',null,null)}

  @Put() @HttpCode(204)
  async put(@Req() req:Request,@Body() body:Preference) {
    await this.service.run(req,'preference',null,null,body)
  }
}
