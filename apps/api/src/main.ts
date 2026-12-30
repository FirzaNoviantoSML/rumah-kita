import 'reflect-metadata'
import { configureHttp } from './http'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { port } from './database'
import { OAuthService } from './auth/oauth.service'

async function bootstrap(){
  if(process.env.NODE_ENV==='production') throw Error('Starter demo hanya untuk pengembangan lokal.')
  const app=await NestFactory.create(AppModule)
  configureHttp(app)
  app.enableShutdownHooks()
  await app.listen(port('API_PORT',3001),'127.0.0.1')
  // The mock provider calls this API back server-to-server.
  app.get(OAuthService).internalBase = await app.getUrl()
  console.log('API lokal:',await app.getUrl())
}
bootstrap().catch(e=>{console.error(e.message);process.exitCode=1})
