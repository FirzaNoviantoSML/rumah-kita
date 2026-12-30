process.env.NEXT_TELEMETRY_DISABLED = "1"
import {readFileSync,existsSync} from 'node:fs'
import {parseEnv} from 'node:util'
const path = new URL('../../.env',import.meta.url)
const env = existsSync(path) ? parseEnv(readFileSync(path,'utf8')) : {}
const port = Number(process.env.API_PORT ?? env.API_PORT ?? 3001)
if(!Number.isInteger(port)||port<1||port>65535||port===3000)throw Error('Periksa API_PORT')
export default {
  transpilePackages:['@rk/ui'],
  async rewrites(){
    // Sprint 02: akun dasar. Sprint 03: pemulihan, masuk dengan penyedia, identitas, sesi perangkat.
    // mock-idp hanya dijawab API pada RK_OAUTH_MODE=mock dan 404 selain itu.
    return ['health','demo/guides','auth/register','auth/verify','auth/resend',
      'auth/login','auth/refresh','auth/logout','me','me/spaces','me/active-space',
      'auth/recovery','auth/reset','auth/oauth/start','auth/oauth','auth/oauth/apple/callback',
      'me/reauth','me/oauth/start','me/oauth','me/identities','me/identities/:identityId',
      'me/sessions','me/sessions/:sessionId','me/sessions/logout-others','me/sessions/logout-all',
      // Sprint 04 · rute keluarga, draf dan penutupan akun
      'me/account','me/vault','me/vault/create','me/vault/open','me/vault/check','me/diaries','me/diaries/:entryId','me/diary-drafts/:spaceId',
      'me/moods','me/moods/:entryId',
      'me/diary-recipient-key','me/diaries/:entryId/audience','spaces/:spaceId/diary-recipients',
      'spaces/:spaceId/shared/diaries','spaces/:spaceId/shared/diaries/:entryId',
      'me/consents/reflection','me/diaries/:entryId/reflection','me/diaries/:entryId/reflection/retry',
      'spaces/:spaceId/agenda/context','spaces/:spaceId/events','spaces/:spaceId/events/:id',
      'spaces/:spaceId/events/:eventId/rsvp','spaces/:spaceId/special-dates','spaces/:spaceId/special-dates/:id',
      'spaces/:spaceId/notifications','spaces/:spaceId/notifications/:id','spaces/:spaceId/notifications/:id/read',
      'spaces/:spaceId/notifications/:id/source','me/notification-preferences',
      'spaces',
      'spaces/:spaceId',
      'spaces/:spaceId/members',
      'spaces/:spaceId/members/:memberId',
      'spaces/:spaceId/leave',
      'spaces/:spaceId/invites',
      'spaces/:spaceId/invites/:inviteId',
      'invites/preview',
      'join-requests',
      'me/join-requests',
      'spaces/:spaceId/join-requests',
      'spaces/:spaceId/join-requests/:requestId/decision',
      'spaces/:spaceId/members/:memberId/role',
      'spaces/:spaceId/ownership',
      'spaces/:spaceId/audit',
      'me/archived-spaces',
      'spaces/:spaceId/restore',
      'spaces/:spaceId/ownership/:transferId',
      'spaces/:spaceId/drafts/:draftKey',
      // Sprint 05 · profil anak, wali, akun kelolaan dan PIN
      'auth/child',
      'me/pin',
      'spaces/:spaceId/children',
      'spaces/:spaceId/children/:childId',
      'spaces/:spaceId/children/:childId/account',
      'spaces/:spaceId/children/:childId/account/pin',
      'spaces/:spaceId/children/:childId/guardians/:memberId',
      'mock-idp/:path*'].map(route=>({
      source:'/api/v1/'+route,
      destination:'http://127.0.0.1:'+port+'/api/v1/'+route
    }))
  }
}
