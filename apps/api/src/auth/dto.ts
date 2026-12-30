import { Transform, Type } from 'class-transformer'
import { IsBoolean, IsDateString, IsEmail, IsIn, IsInt, IsOptional, IsString, IsTimeZone,
  IsUUID, Length, Matches, Max, MaxLength, Min } from 'class-validator'
import type { components } from '@rk/contracts'
import { DisplayNameDto } from '../http'

type PostAuthLoginDto = Schema['PostAuthLoginDto']
type PostAuthRegisterDto = Schema['PostAuthRegisterDto']
type PostAuthResendDto = Schema['PostAuthResendDto']
type PostAuthVerifyDto = Schema['PostAuthVerifyDto']
type PutMeDto = Schema['PutMeDto']
type PutMeActiveSpaceDto = Schema['PutMeActiveSpaceDto']
type Schema = components['schemas']
type AppleCallbackContract = Schema['AppleCallbackDto']
type PostAuthOauthDto = Schema['PostAuthOauthDto']
type PostAuthOauthStartDto = Schema['PostAuthOauthStartDto']
type PostAuthRecoveryDto = Schema['PostAuthRecoveryDto']
type PostAuthResetDto = Schema['PostAuthResetDto']
type PostMeOauthDto = Schema['PostMeOauthDto']
type PostMeOauthStartDto = Schema['PostMeOauthStartDto']
type PostMeReauthDto = Schema['PostMeReauthDto']

class EmailDto {
  @Transform(({value}: { value:unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail({ allow_utf8_local_part:false })
  @MaxLength(254)
  email!: string
}

export class LoginDto extends EmailDto implements PostAuthLoginDto {
  @IsString() @Length(15,128) password!: string
}

export class RegisterDto extends LoginDto implements PostAuthRegisterDto {
  @Transform(({value}: {value:unknown}) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1,100) @Matches(/^[^\x00-\x1F\x7F]+$/u) displayName!: string
  @IsString() @Length(15,128) confirmPassword!: string
}

export class ResendDto extends EmailDto implements PostAuthResendDto {
  @Matches(/^[a-f0-9]{64}$/) verificationKey!: string
}

export class VerifyDto extends ResendDto implements PostAuthVerifyDto {
  @Matches(/^[0-9]{6}$/) code!: string
}

export class OnboardDto extends DisplayNameDto implements PutMeDto {
  @Matches(/^(?!0000)\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) bornOn!: string
  @IsIn(['child','teen','adult','senior']) layout!: Schema['PutMeDto']['layout']
  @IsTimeZone() @MaxLength(64) @Matches(/^(?:UTC|[A-Za-z_]+\/[A-Za-z0-9_+\-/]+)$/) zone!: string
  @IsBoolean() hideName!: boolean
}

export class ChooseSpaceDto implements PutMeActiveSpaceDto {
  @IsUUID() spaceId!: string
}

export class SpacesDto {
  @IsOptional() @IsString() @Length(1,1024) cursor?: string
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20
  @IsIn(['createdAt:desc','createdAt:asc']) sort = 'createdAt:desc'
}

export class RecoveryDto extends EmailDto implements PostAuthRecoveryDto {}

export class ResetDto implements PostAuthResetDto {
  @Matches(/^[a-f0-9]{64}$/) token!: string
  @IsString() @Length(15,128) password!: string
  @IsString() @Length(15,128) confirmPassword!: string
}

export class OauthStartDto implements PostAuthOauthStartDto {
  @IsIn(['google','apple']) provider!: 'google'|'apple'
}

export class OauthDto implements PostAuthOauthDto {
  @IsIn(['google','apple']) provider!: 'google'|'apple'
  @IsString() @Length(1,4096) code!: string
  @Matches(/^[lkr][ga]\.[a-f0-9]{64}$/) state!: string
}

export class MeOauthStartDto implements PostMeOauthStartDto {
  @IsIn(['google','apple']) provider!: 'google'|'apple'
  @IsIn(['link','reauth']) purpose!: 'link'|'reauth'
}

export class MeOauthDto extends OauthDto implements PostMeOauthDto {}

export class ReauthDto implements PostMeReauthDto {
  @IsString() @Length(15,128) password!: string
}

/** Apple posts these as a form. Unknown fields are rejected like everywhere else. */
export class AppleCallbackDto implements AppleCallbackContract {
  @IsOptional() @IsString() @MaxLength(4096) code?: string
  @IsOptional() @IsString() @MaxLength(4096) state?: string
  @IsOptional() @IsString() @MaxLength(120) error?: string
  @IsOptional() @IsString() @MaxLength(500) error_description?: string
  @IsOptional() @IsString() @MaxLength(4096) user?: string
  @IsOptional() @IsString() @MaxLength(8192) id_token?: string
}
