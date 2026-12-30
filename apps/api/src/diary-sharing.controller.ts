import {BadRequestException,Body,ConflictException,Controller,ForbiddenException,Get,NotFoundException,
  Param,ParseUUIDPipe,Put,Req} from '@nestjs/common'
import {Type} from 'class-transformer'
import {ArrayMaxSize,ArrayUnique,IsArray,IsIn,IsInt,IsUUID,Matches,Max,Min,ValidateIf,ValidateNested} from 'class-validator'
import {DataSource} from 'typeorm'
import type {AuthenticatedRequest as Request} from './access.guard'
import {VaultAuthorization} from './vault.controller'

const point=/^04[a-f0-9]{128}$/
const wrapped=/^[a-f0-9]{120}$/
const ifNotNull=ValidateIf((_,value)=>value!==null)

class RecipientKey {
  @IsUUID('4') version!:string
  @ifNotNull @IsUUID('4') previous!:string|null
  @Matches(point) publicKey!:string
  @Matches(wrapped) wrappedKey!:string
}

class ReaderEnvelope {
  @IsUUID('4') memberId!:string
  @IsUUID('4') keyVersion!:string
  @Matches(point) publicKey!:string
  @Matches(point) ephemeralKey!:string
  @Matches(wrapped) wrappedKey!:string
}

class AudienceWrite {
  @IsIn(['private','selected','family']) mode!:'private'|'selected'|'family'
  @IsInt() @Min(1) @Max(2147483646) revision!:number
  @IsInt() @Min(0) @Max(2147483646) accessRevision!:number
  @ifNotNull @IsUUID('4') spaceId!:string|null
  @ifNotNull @Matches(/^(?:[a-f0-9]{2}){29,32768}$/) ciphertext!:string|null
  @IsArray() @ArrayMaxSize(100) @ArrayUnique((value:unknown)=>(value as ReaderEnvelope|null)?.memberId)
  @ValidateNested({each:true}) @Type(()=>ReaderEnvelope) recipients!:ReaderEnvelope[]
}

@Controller()
export class DiarySharingController {
  constructor(private db:DataSource,private vault:VaultAuthorization) {}

  private async apply(req:Request,action:string,room:string|null=null,entry:string|null=null,
    data:object|null=null,binding:unknown=null) {
    const proof=await this.vault.authorizeContent(req,['sharing',action,room,entry,binding])
    const [{result}]=await this.db.query('SELECT rk.diary_sharing($1,$2,$3,$4,$5,$6) AS result',
      [req.session.sessionId,proof,action,room,entry,JSON.stringify(data)])
    if(result.error==='missing')throw new NotFoundException()
    if(result.error==='conflict')throw new ConflictException()
    if(result.error)throw new ForbiddenException()
    return result
  }

  @Get('me/diary-recipient-key')
  getKey(@Req() req:Request){return this.apply(req,'get-key')}

  @Put('me/diary-recipient-key')
  putKey(@Req() req:Request,@Body() body:RecipientKey) {
    return this.apply(req,'put-key',null,null,body,[body.version,body.previous,body.publicKey,body.wrappedKey])
  }

  @Get('spaces/:spaceId/diary-recipients')
  recipients(@Req() req:Request,@Param('spaceId',ParseUUIDPipe) spaceId:string) {
    return this.apply(req,'directory',spaceId)
  }

  @Get('me/diaries/:entryId/audience')
  audience(@Req() req:Request,@Param('entryId',ParseUUIDPipe) entryId:string) {
    return this.apply(req,'get-audience',null,entryId)
  }

  @Put('me/diaries/:entryId/audience')
  share(@Req() req:Request,@Param('entryId',ParseUUIDPipe) entryId:string,@Body() body:AudienceWrite) {
    const publishing=body.mode!=='private'
    if(publishing?(!body.spaceId||!body.ciphertext||!body.recipients.length):
      (body.spaceId!==null||body.ciphertext!==null||body.recipients.length))throw new BadRequestException()
    const boxes=body.recipients.map(box=>[box.memberId,box.keyVersion,box.publicKey,box.ephemeralKey,box.wrappedKey])
    const binding=[body.mode,body.revision,body.accessRevision,body.ciphertext,boxes]
    return this.apply(req,'put-audience',body.spaceId,entryId,body,binding)
  }

  @Get('spaces/:spaceId/shared/diaries')
  list(@Req() req:Request,@Param('spaceId',ParseUUIDPipe) spaceId:string){
    return this.apply(req,'list',spaceId)
  }

  @Get('spaces/:spaceId/shared/diaries/:entryId')
  read(@Req() req:Request,@Param('spaceId',ParseUUIDPipe) spaceId:string,@Param('entryId',ParseUUIDPipe) entryId:string) {
    return this.apply(req,'read',spaceId,entryId)
  }
}
