import { AgendaController, AgendaPreferencesController, AgendaService } from './agenda.controller'
import { DiaryController, DiaryDraftController } from './diary.controller'
import { MoodController } from './mood.controller'
import { DiarySharingController } from './diary-sharing.controller'
import { DiaryReflectionController } from './diary-reflection.controller'
import { VaultController,VaultAuthorization } from './vault.controller'
import { FamilyController } from './family.controller'
import { ChildController } from './children.controller'
import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { TypeOrmModule } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'
import type { GuideResponse, HealthResponse } from '@rk/contracts'
import { DemoGuideRow } from './article.entity'
import { dbOptions } from './database'
import { openRuntime } from './runtime-role'
import { SessionGuard, SessionVerifier, BootstrapRoute } from './access.guard'

import { Sessions } from './auth/sessions'
import { AuthController } from './auth/auth.controller'
import { MeController } from './auth/me.controller'
import { VerificationMail } from './auth/mail'
import { RateLimiter } from './auth/rate-limit'
import { OAuthService } from './auth/oauth.service'
import { OAuthController } from './auth/oauth.controller'
import { AccountController } from './auth/account.controller'
import { MockIdpController } from './auth/mock-idp.controller'

@Controller()
class StarterController {
  private readonly articles:Repository<DemoGuideRow>
  constructor(db:DataSource) { this.articles=db.getRepository(DemoGuideRow) }

  @Get('health')
  @BootstrapRoute()
  async health():Promise<HealthResponse>{
    try {
      await this.articles.query('SELECT id FROM rk.demo_guides LIMIT 1')
      return {status:'ok',database:'ready'}
    } catch {
      throw new ServiceUnavailableException('Database belum siap.')
    }
  }

  // Khusus demonstrasi lokal. Kontrak /guides memerlukan akun yang terautentikasi.
  @Get('demo/guides')
  @BootstrapRoute()
  async guides():Promise<GuideResponse>{
    const items=await this.articles.find({
      select:{id:true,title:true,topic:true,body:true},
      order:{id:'ASC'},take:3
    })
    return {items}
  }
}
@Module({
  imports:[TypeOrmModule.forRootAsync({
    useFactory: () => ({...dbOptions(), retryAttempts:1}),
    dataSourceFactory: () => openRuntime(dbOptions())
  })],
  providers:[AgendaService,VaultAuthorization,Sessions,VerificationMail,RateLimiter,OAuthService,{provide:SessionVerifier,useExisting:Sessions},
    {provide:APP_GUARD,useClass:SessionGuard}],
  controllers:[StarterController,AgendaController,AgendaPreferencesController,VaultController,DiaryController,DiaryDraftController,MoodController,DiarySharingController,DiaryReflectionController,FamilyController,ChildController,AuthController,OAuthController,AccountController,MockIdpController,MeController]
})
export class AppModule {}
