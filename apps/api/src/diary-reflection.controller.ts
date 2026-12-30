import {Body,ConflictException,Controller,Delete,ForbiddenException,Get,HttpCode,NotFoundException,
  Param,ParseUUIDPipe,Post,Put,Req} from '@nestjs/common'
import {Equals,IsInt,IsUUID,Matches,Max,Min,ValidateIf} from 'class-validator'
import {DataSource} from 'typeorm'
import type {AuthenticatedRequest as Request} from './access.guard'
import {AppError} from './http'
import {VaultAuthorization} from './vault.controller'

class GrantConsent {
  @Equals('mock-local-v1') policyVersion!:string
}
class ClaimReflection {
  @IsInt() @Min(1) @Max(2147483646) revision!:number
  @IsUUID('4') consentId!:string
}
class CompleteReflection extends ClaimReflection {
  @IsUUID('4') attempt!:string
  @ValidateIf((_,value)=>value!==null) @Matches(/^(?:[a-f0-9]{2}){29,4096}$/) ciphertext!:string|null
}

@Controller('me')
export class DiaryReflectionController {
  constructor(private db:DataSource,private vault:VaultAuthorization) {}

  private async apply(req:Request,action:string,entry:string|null=null,data:object|null=null,binding:unknown=null) {
    const proof=await this.vault.authorizeContent(req,['reflection',action,entry,binding])
    const [{result}]=await this.db.query('SELECT rk.diary_reflection($1,$2,$3,$4,$5) AS result',
      [req.session.sessionId,proof,action,entry,JSON.stringify(data)])
    if(result.error==='missing')throw new NotFoundException()
    if(result.error==='conflict')throw new ConflictException()
    if(result.error==='consent')throw new AppError(403,'REFLECTION_CONSENT_REQUIRED','Aktifkan persetujuan refleksi terlebih dahulu.')
    if(result.error)throw new ForbiddenException()
    return result
  }

  @Get('consents/reflection')
  get(@Req() req:Request){return this.apply(req,'get-consent')}

  @Put('consents/reflection')
  grant(@Req() req:Request,@Body() body:GrantConsent){return this.apply(req,'grant',null,body,[body.policyVersion])}

  @Delete('consents/reflection') @HttpCode(204)
  async revoke(@Req() req:Request){await this.apply(req,'revoke')}

  @Get('diaries/:entryId/reflection')
  read(@Req() req:Request,@Param('entryId',ParseUUIDPipe) entryId:string){return this.apply(req,'read',entryId)}

  @Post('diaries/:entryId/reflection/retry') @HttpCode(200)
  claim(@Req() req:Request,@Param('entryId',ParseUUIDPipe) entryId:string,@Body() body:ClaimReflection) {
    return this.apply(req,'claim',entryId,body,[body.revision,body.consentId])
  }

  @Put('diaries/:entryId/reflection') @HttpCode(204)
  async complete(@Req() req:Request,@Param('entryId',ParseUUIDPipe) entryId:string,@Body() body:CompleteReflection) {
    await this.apply(req,'complete',entryId,body,[body.revision,body.consentId,body.attempt,body.ciphertext])
  }
}
