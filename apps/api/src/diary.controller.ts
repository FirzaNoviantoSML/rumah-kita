import {BadRequestException,Body,ConflictException,Controller,Delete,ForbiddenException,Get,Headers,HttpCode,NotFoundException,Param,ParseUUIDPipe,Post,Put,Req} from '@nestjs/common'
import {IsInt,IsUUID,Matches,Max,Min,ValidateIf} from 'class-validator'
import {DataSource} from 'typeorm'
import {VaultAuthorization} from './vault.controller'
import type {AuthenticatedRequest as Request} from './access.guard'

export class Content {
  @Matches(/^(?:[a-f0-9]{2}){29,32768}$/) ciphertext!:string
}
export class Create extends Content {
  @IsUUID('4') id!:string
}
export class Update extends Content {
  @IsInt() @Min(1) @Max(2147483646) revision!:number
}
type Action='list'|'read'|'create'|'update'|'delete'
@Controller('me/diaries')
export class DiaryController {
  constructor(private db:DataSource,private vault:VaultAuthorization) {}
  private async apply(req:Request,action:Action,id:string|null=null,revision:number|null=null,ciphertext:string|null=null) {
    const proof=await this.vault.authorizeContent(req,['diary',action,id,revision,ciphertext])
    const [{result}]=await this.db.query('SELECT rk.private_diary($1,$2,$3,$4,$5,$6) AS result',
      [req.session.sessionId,proof,action,id,revision,ciphertext])
    if(result.error==='missing')throw new NotFoundException()
    if(result.error==='conflict')throw new ConflictException()
    if(result.error)throw new ForbiddenException()
    return result
  }
  @Get()
  list(@Req() req:Request){return this.apply(req,'list')}
  @Get(':entryId')
  read(@Req() req:Request,@Param('entryId',ParseUUIDPipe) id:string){return this.apply(req,'read',id)}
  @Post()
  create(@Req() req:Request,@Body() body:Create){return this.apply(req,'create',body.id,null,body.ciphertext)}
  @Put(':entryId')
  update(@Req() req:Request,@Param('entryId',ParseUUIDPipe) id:string,@Body() body:Update){
    return this.apply(req,'update',id,body.revision,body.ciphertext)
  }
  @Delete(':entryId') @HttpCode(204)
  async remove(@Req() req:Request,@Param('entryId',ParseUUIDPipe) id:string,@Headers('x-diary-revision') value:string){
    if(!/^[1-9][0-9]{0,9}$/.test(value)||Number(value)>2147483646)throw new BadRequestException()
    await this.apply(req,'delete',id,Number(value))
  }
}

class DraftWrite extends Content {
  @IsUUID('4') version!:string
  @ValidateIf((_,value)=>value!==null) @IsUUID('4') previous!:string|null
}

@Controller('me/diary-drafts')
export class DiaryDraftController {
  constructor(private db:DataSource,private vault:VaultAuthorization) {}

  private async apply(req:Request,spaceId:string,action:'get'|'put'|'delete',
    previous:string|null=null,version:string|null=null,ciphertext:string|null=null) {
    const proof=await this.vault.authorizeContent(req,['diary-draft',action,spaceId,previous,version,ciphertext])
    const [{result}]=await this.db.query('SELECT rk.diary_draft($1,$2,$3,$4,$5,$6,$7) AS result',
      [req.session.sessionId,proof,action,spaceId,previous,version,ciphertext])
    if(result.error==='missing')throw new NotFoundException()
    if(result.error==='conflict')throw new ConflictException()
    if(result.error)throw new ForbiddenException()
    return result
  }

  @Get(':spaceId')
  get(@Req() req:Request,@Param('spaceId',new ParseUUIDPipe({version:'4'})) spaceId:string) {
    return this.apply(req,spaceId,'get')
  }

  @Put(':spaceId')
  put(@Req() req:Request,@Param('spaceId',new ParseUUIDPipe({version:'4'})) spaceId:string,@Body() body:DraftWrite) {
    if(body.version===body.previous)throw new BadRequestException()
    return this.apply(req,spaceId,'put',body.previous,body.version,body.ciphertext)
  }

  @Delete(':spaceId') @HttpCode(204)
  async delete(@Req() req:Request,@Param('spaceId',new ParseUUIDPipe({version:'4'})) spaceId:string,
    @Headers('x-diary-draft-version') previous:string) {
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(previous))
      throw new BadRequestException()
    await this.apply(req,spaceId,'delete',previous)
  }
}
