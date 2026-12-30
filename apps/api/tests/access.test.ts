import 'reflect-metadata'
import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { Body, Controller, Get, HttpCode, Module, Param, Post, Req } from '@nestjs/common'
import { APP_GUARD, NestFactory } from '@nestjs/core'
import { type Membership, type SessionState, type SpaceState, type ScopedId,
  type SpaceContext, requireSpace, requireObject, requireCursor, isGuardian } from '../src/access'
import { SessionGuard, SessionVerifier, CookieSession, type AuthenticatedRequest } from '../src/access.guard'
import { configureHttp, DisplayNameDto } from '../src/http'

const session = (id:string): SessionState => ({
  accountId:'account-'+id, sessionId:'session-' + id, profileId:id, expiresAt:new Date(Date.now()+60000),
  revokedAt:null, accountDisabledAt:null, profileDeletedAt:null, profileStatus:'active'
})
const member = (spaceId:string, profileId:string): Membership => ({
  spaceId, id:spaceId + '-' + profileId, profileId, role:'member', leftAt:null
})
const space = (id:string, profileId:string): SpaceState => ({
  id, kind:'core', personalOwner:null, archivedAt:null, member:member(id,profileId)
})
const origin = 'https://example.invalid'
const actors = new Map<string, SessionState>()
const rooms = new Map<string, SpaceState>()
const documents = [
  {spaceId:'A', id:'same', reader:'A-one', title:'Ruang A', internal:'restricted'},
  {spaceId:'B', id:'same', reader:'B-two', title:'Ruang B', internal:'restricted'}
]
const cursor = {spaceId:'A', memberId:'A-one', profileId:'one'}

class TestVerifier extends SessionVerifier {
  readonly origin = origin
  readonly refreshCookie = 'test_session'
  async bearer(token: string) { return actors.get(token) ?? null }
  async refresh(value:string, csrf:string) {
    return value === 'fake' && csrf === 'valid' ? actors.get('one') ?? null : null
  }
}

function context(req: AuthenticatedRequest, room: string) {
  return requireSpace(req.session, room, rooms.get(room + req.session.profileId) ?? null)
}

async function load(scope: SpaceContext, id:string, action:'read'|'write') {
  const find = async (key: ScopedId) =>
    documents.find(row => row.spaceId === key.spaceId && row.id === key.id) ?? null
  const row = await requireObject(scope, id, action, find, (actor, object) => {
    if (actor.memberId !== object.reader) return null
    return actor.role === 'owner' ? ['read','write'] : ['read']
  })
  return {title:row.title}
}

// Isolated Nest application. No fixture or verifier is imported into AppModule.
@Controller()
class TestController {
  @Get('space/:room/item/:id')
  detail(@Req() req:AuthenticatedRequest, @Param('room') room:string, @Param('id') id:string) {
    return load(context(req, room), id, 'read')
  }

  @Get('space/:room/next')
  async list(@Req() req:AuthenticatedRequest, @Param('room') room:string) {
    const scope = context(req, room)
    requireCursor(scope, cursor)
    return [await load(scope, 'same', 'read')]
  }

  @Post('space/:room/edit')
  edit(@Req() req:AuthenticatedRequest, @Param('room') room:string) {
    return load(context(req, room), 'same', 'write')
  }

  @Post('validate')
  validate(@Body() input:DisplayNameDto) {
    if (input.displayName === 'restricted') throw Error(input.displayName)
    return {displayName:input.displayName}
  }

  @CookieSession()
  @Post('end')
  @HttpCode(204)
  end() {}
}

@Module({
  controllers:[TestController],
  providers:[{provide:SessionVerifier, useClass:TestVerifier}, {provide:APP_GUARD, useClass:SessionGuard}]
})
class TestModule {}

let base:string
let app: Awaited<ReturnType<typeof NestFactory.create>>
before(async () => {
  app = await NestFactory.create(TestModule, {logger:false, abortOnError:false})
  configureHttp(app)
  await app.listen(0,'127.0.0.1')
  base = await app.getUrl() + '/api/v1/'
})
after(async () => { await app?.close() })

beforeEach(() => {
  rooms.clear()
  for (const id of ['one','two']) {
    actors.set(id, session(id))
    for (const room of ['A','B']) rooms.set(room+id, space(room,id))
  }
})

async function request(path:string, status:number, who='one', body?:unknown, headers?:Record<string,string>) {
  const response = await fetch(base+path, {
    method:body === undefined ? 'GET' : 'POST',
    headers:headers ?? {authorization:'Bearer '+who, 'content-type':'application/json'},
    body:JSON.stringify(body)
  })
  assert.equal(response.status, status)
  assert.equal(response.headers.get('cache-control'),'no-store')
  const text = await response.text()
  if (status === 204) { assert.equal(text,''); return }
  const result = JSON.parse(text)
  if (status >= 400) {
    assert.deepEqual(Object.keys(result).sort(), ['code','message','requestId'])
    assert.match(result.requestId, /^[a-f0-9-]{36}$/)
    assert.doesNotMatch(text,/restricted|Ruang [AB]|fake/)
    return {code:result.code, message:result.message}
  }
  return result
}

test('ID sama di dua keluarga, atribut dibatasi, penolakan setara objek hilang', async () => {
  assert.deepEqual(await request('space/A/item/same',200), {title:'Ruang A'})
  assert.deepEqual(await request('space/B/item/same',200,'two'), {title:'Ruang B'})
  const hidden = await request('space/B/item/same',404)
  assert.deepEqual(hidden,await request('space/B/item/missing',404))
  assert.deepEqual(hidden,await request('space/A/item/same',404,'two'))
  assert.equal(hidden.code,'NOT_FOUND')
})

test('sesi dan profil diperiksa kembali setiap kali', async () => {
  const path = 'space/A/item/same'
  await request(path,401,'one',undefined,{})
  await request(path,401,'unknown')
  for (const change of [{expiresAt:new Date(0)}, {revokedAt:new Date()}, {accountDisabledAt:new Date()},
    {profileDeletedAt:new Date()}, {profileStatus:'memorial' as const}, {profileStatus:'closed' as const}]) {
    actors.set('one',{...session('one'),...change})
    assert.equal((await request(path,401)).code,'INVALID_SESSION')
  }
})

test('peran dan izin tindakan tidak diwarisi dari tampilan, hubungan atau pilihan ruang',async () => {
  const membership = rooms.get('Aone')!.member!
  Object.assign(membership, {layout:'adult', kinLabel:'Owner', lastSpaceId:'A'})
  const edit = (status:number) => request('space/A/edit',status,'one',{})
  assert.equal((await edit(403)).code,'NOT_ALLOWED')
  membership.role = 'owner'
  await edit(201)
  membership.role = 'member'
  await edit(403)
})

test('cursor, tautan lama, keluar, keanggotaan baru, pending dan arsip',async () => {
  await request('space/A/next',200)
  await request('space/B/next',404,'two')
  await request('space/A/next',404,'two')
  const room = rooms.get('Aone')!
  room.member!.leftAt = new Date()
  for (const state of [room.member, null, {...member('A','one'), id:'new'}]) {
    room.member = state
    await request('space/A/next',404)
    await request('space/A/item/same',404)
  }
  room.member = member('A','one')
  room.archivedAt = new Date()
  await request('space/A/item/same',404)
})

test('kepemilikan pribadi dan hubungan wali terikat masa keanggotaan dan ruang', () => {
  const personal = {...space('P','one'),kind:'personal' as const,personalOwner:'one'}
  assert.equal(requireSpace(session('one'),'P',personal).profileId,'one')
  assert.throws(() => requireSpace(session('two'),'P',{...personal,member:member('P','two')}))
  const a = requireSpace(session('one'),'A',rooms.get('Aone')!)
  const b = requireSpace(session('one'),'B',rooms.get('Bone')!)
  const child = member('A','two')
  const link = {spaceId:'A', guardianId:a.memberId, childId:child.id, verifiedAt:new Date(), endedAt:null}
  assert.ok(isGuardian(a,child,link))
  assert.ok(!isGuardian(b,member('B','two'),link))
  assert.ok(!isGuardian(a,child,{...link,verifiedAt:null}))
  assert.ok(!isGuardian(a,child,{...link,endedAt:new Date()}))
  assert.ok(!isGuardian(a,{...child,leftAt:new Date()},link))
})

test('DTO memotong spasi, menolak tipe salah, kolom asing dan nama di luar batas', async () => {
  const post = (body:unknown,status:number) => request('validate',status,'one',body)
  assert.deepEqual(await post({displayName:' X '},201),{displayName:'X'})
  await post({displayName:'y'.repeat(100)},201)
  for (const input of [{displayName:' '},{displayName:12},{displayName:'x'.repeat(101)},
    {displayName:'ok', restricted:'fake'},{displayName:['fake']}]) {
    assert.equal((await post(input,400)).code,'BAD_REQUEST')
  }
  await post({displayName:'restricted'},500)
})

test('cookie, CSRF dan origin harus cocok. Sesi dicabut gagal dan logout sukses tanpa isi', async () => {
  const headers = {origin,cookie:'test_session=fake','x-csrf-token':'valid'}
  const send = (status:number, changes:Record<string,string>) => request('end',status,'one',{}, {...headers,...changes})
  await send(204,{})
  await send(401,{cookie:''})
  await send(403,{'x-csrf-token':''})
  await send(401,{'x-csrf-token':'wrong'})
  await send(403,{origin:'https://other.invalid'})
  actors.get('one')!.revokedAt = new Date()
  await send(401,{})
})
