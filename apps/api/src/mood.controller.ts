import {BadRequestException,Body,ConflictException,Controller,Delete,ForbiddenException,Get,Headers,
  HttpCode,NotFoundException,Param,ParseUUIDPipe,Post,Put,Req} from '@nestjs/common'
import {DataSource} from 'typeorm'
import {Create,Update} from './diary.controller'
import {VaultAuthorization} from './vault.controller'
import type {AuthenticatedRequest as Request} from './access.guard'

@Controller('me/moods')
export class MoodController {
  constructor(private db:DataSource,private vault:VaultAuthorization) {}

  private async apply(req:Request,action:'list'|'create'|'read'|'update'|'delete',id:string|null=null,
    revision:number|null=null,ciphertext:string|null=null) {
    const proof=await this.vault.authorizeContent(req,['mood',action,id,revision,ciphertext])
    const [{result}]=await this.db.query('SELECT rk.private_mood($1,$2,$3,$4,$5,$6) AS result',
      [req.session.sessionId,proof,action,id,revision,ciphertext])
    if(result.error==='missing')throw new NotFoundException()
    if(result.error==='conflict')throw new ConflictException()
    if(result.error)throw new ForbiddenException()
    return result
  }

  @Get()
  list(@Req() req:Request){return this.apply(req,'list')}

  @Post()
  create(@Req() req:Request,@Body() body:Create){return this.apply(req,'create',body.id,null,body.ciphertext)}

  @Get(':entryId')
  read(@Req() req:Request,@Param('entryId',ParseUUIDPipe) id:string){return this.apply(req,'read',id)}

  @Put(':entryId')
  update(@Req() req:Request,@Param('entryId',ParseUUIDPipe) id:string,@Body() body:Update) {
    return this.apply(req,'update',id,body.revision,body.ciphertext)
  }

  @Delete(':entryId') @HttpCode(204)
  async remove(@Req() req:Request,@Param('entryId',ParseUUIDPipe) id:string,@Headers('x-mood-revision') value:string) {
    if(!/^[1-9][0-9]{0,9}$/.test(value)||Number(value)>2147483646)throw new BadRequestException()
    await this.apply(req,'delete',id,Number(value))
  }
}
