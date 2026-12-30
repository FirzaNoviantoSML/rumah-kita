import 'reflect-metadata'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID,randomBytes } from 'node:crypto'
import { NestFactory } from '@nestjs/core'
import { DataSource } from 'typeorm'
import { AppModule } from '../dist/app.module.js'
import { configureHttp } from '../dist/http.js'
import { dbOptions } from '../dist/database.js'
import { VerificationMail } from '../dist/auth/mail.js'
import { Sessions } from '../dist/auth/sessions.js'
import { OAuthService } from '../dist/auth/oauth.service.js'
import { RateLimiter } from '../dist/auth/rate-limit.js'

const unique = () => randomUUID().slice(0, 8)
const address = () => 'rk05-' + unique() + '@example.test'
const password = 'kata sandi untuk uji lokal'
const onboarding = { displayName: 'Dina', bornOn: '1994-10-20', layout: 'adult', zone: 'Asia/Jakarta', hideName: false }
const macUa = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
test('Sprint 05 • profil anak, wali, PIN dan akun kelolaan', async t => {
  const owner = await new DataSource(dbOptions('owner')).initialize()
  const runner = owner.createQueryRunner()
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false })
  // Rolled back by default. Only a dedicated *_integration_dev database may commit (needed for real concurrency).
  const live = process.env.RK_TEST_COMMIT === '1' && /_integration_dev$/.test(owner.options.database)
  const query = (sql, args) => runner.query(sql, args)
  const count = async (sql, args) => Number((await query(sql, args))[0].count)
  const db = app.get(DataSource)
  const sent = new Map()
  const resets = new Map()
  try {
    if (!live) {
      await runner.startTransaction()
      let tail = Promise.resolve()
      db.query = (sql, args) => {
        const result = tail.then(async () => {
          await query('SET LOCAL ROLE "' + dbOptions().username + '"')
          const rows = await query(sql, args)
          await query('RESET ROLE')
          return rows
        })
        tail = result.then(() => {}, () => {})
        return result
      }
    }
    const rawQuery=db.query.bind(db)
    db.query=async(...args)=>{
      try { return await rawQuery(...args) }
      catch(e) { console.error('SQL',e.code,e.position); throw e }
    }
    const mail = app.get(VerificationMail)
    mail.deliver = async (to, code) => { sent.set(to, [...(sent.get(to) ?? []), code]) }
    mail.deliverReset = async (to, link) => { resets.set(to, [...(resets.get(to) ?? []), link]) }
    configureHttp(app)
    await app.listen(0, '127.0.0.1')
    const api = await app.getUrl()
    app.get(OAuthService).internalBase = api
    const base = api + '/api/v1/'
    const origin = app.get(Sessions).origin

    async function call(method, path, { body, headers = {}, expected, raw } = {}) {
      const response = await fetch(base + path, { method, redirect: 'manual',
        headers: { origin, ...(body && !raw ? { 'content-type': 'application/json' } : {}), ...headers },
        body: raw ?? (body ? JSON.stringify(body) : undefined) })
      assert.equal(response.headers.get('cache-control'),'no-store')
      const text = await response.text()
      let data = {}
      try { data = text ? JSON.parse(text) : {} } catch { data = { text } }
      if (expected) assert.equal(response.status, expected, method + ' ' + path + ' → ' + response.status)
      if (response.status >= 400 && response.headers.get('content-type')?.includes('json')) {
        assert.deepEqual(Object.keys(data).sort(), ['code', 'message', 'requestId'], 'bentuk galat aman')
      }
      return { status: response.status, data, headers: response.headers, cookies: response.headers.getSetCookie(), text }
    }
    const cookieOf = (response, name) => response.cookies.find(c => c.startsWith(name + '='))?.split(';')[0]
    const bearer = session => ({ authorization: 'Bearer ' + session.accessToken })

    // ---- fixtures: every address is unique to this run
    async function createUser({ ua = macUa, email = address(), onboard = true } = {}) {
      const pending = (await call('POST', 'auth/register', { body: { displayName: 'Uji', email, password, confirmPassword: password }, expected: 202 })).data
      const verified = await call('POST', 'auth/verify', { body: { email, ...pending, code: sent.get(email).at(-1) }, headers: { 'user-agent': ua }, expected: 200 })
      const user = { email, ...verified.data, refresh: cookieOf(verified, 'rk_refresh'), csrfCookie: cookieOf(verified, 'rk_csrf') }
      if (onboard) await call('PUT', 'me', { body: onboarding, headers: bearer(user), expected: 200 })
      return user
    }
    const reauth = (session, expected = 200) => call('POST', 'me/reauth', { body: { password }, headers: bearer(session), expected })

    const request=async(user,method,path,body,expected=200)=>(await call(method,path,{body,headers:bearer(user),expected})).data
    const get=(user,path,status)=>request(user,'GET',path,undefined,status)
    const del=(user,path,status=204)=>request(user,'DELETE',path,undefined,status)
    const put=(user,path,body,status)=>request(user,'PUT',path,body,status)
    const post=(user,path,body,status)=>request(user,'POST',path,body,status)
    const race=async(users,method,path,body)=>Promise.all(users.map(user=>call(method,path,{headers:bearer(user),body}))).then(r=>r.map(x=>x.status).sort())

    const mom = await createUser(), dad = await createUser(), aunt = await createUser(), grandpa = await createUser(), outsider = await createUser()
    const { zone } = onboarding
    const make = (user, label, kind = 'core') => post(user, 'spaces', { label, zone, kind, emblem: 'sun' }, 201)
    const family = await make(mom, 'Keluarga Uji'), alien = await make(outsider, 'Keluarga Lain')
    const F = 'spaces/' + family.id, X = 'spaces/' + alien.id
    const mid = async (user, space = F) => (await get(user, space)).membership.id
    async function enroll(user, role) {
      const inv = await post(mom, F + '/invites', undefined, 201)
      const j = await post(user, 'join-requests', { token: inv.token }, 202)
      await put(mom, 'spaces/' + j.spaceId + '/join-requests/' + j.id + '/decision', { decision: 'approved' })
      const id = await mid(user)
      if (role) await put(mom, F + '/members/' + id + '/role', { role })
      return id
    }
    const dadId = await enroll(dad, 'admin'), auntId = await enroll(aunt), grandpaId = await enroll(grandpa)
    const momId = await mid(mom)
    const born = years => new Date(Date.now() - years * 365.25 * 86400000 - 15 * 86400000).toISOString().slice(0, 10)
    const confirmed = { confirmed: true, setsAge: false }
    const req = { step: 'request', ...confirmed }, appr = { step: 'approve', ...confirmed }
    const gUrl = (cid, member) => F + '/children/' + cid + '/guardians/' + member
    // Wali sah: yang bersangkutan mengajukan, pengelola lain menyetujui (D-34).
    const vouch = async (cid, who) => {
      const other = who === dad ? mom : dad
      const gid = who === dad ? await mid(dad) : momId
      await reauth(who); await reauth(other)
      await put(who, gUrl(cid, gid), req, 204)
      await put(other, gUrl(cid, gid), appr, 204)
    }
    const pinOf = tag => tag
    let freeLimits = true
    const login = (username, pin, expected) => (freeLimits && app.get(RateLimiter).slots.clear(), call('POST', 'auth/child', { body: { username, pin }, expected }))
    const rawIdentity = async name => (await query("select * from rk.identities where provider='username' and subject=$1", [name]))[0]
    const tag = unique()
    const U1 = 'adik.' + tag, U2 = 'baru.' + tag
    let child, childId, session
    const detail = (user, id = childId, status) => get(user, F + '/children/' + id, status)

    await t.test('profil tanpa login dan visibilitas D-16 untuk anggota biasa', async () => {
      await post(aunt, F + '/children', { displayName: 'X' }, 403)
      await post(mom, F + '/children', { displayName: ' ' }, 400)
      await post(mom, F + '/children', { displayName: 'Dewasa', bornOn: born(30) }, 422)
      await post(mom, F + '/children', { displayName: 'Besok', bornOn: '2999-01-01' }, 422)
      await post(mom, F + '/children', { displayName: 'Salah', bornOn: '2020-02-31' }, 400)
      await post(mom, F + '/children', { displayName: 'Salah', extra: true }, 400)
      child = await post(mom, F + '/children', { displayName: '  Adik Uji  ', bornOn: born(8) }, 201)
      childId = child.id
      assert.equal(child.displayName, 'Adik Uji')
      assert.equal(child.accountState, 'profileOnly')
      assert.deepEqual(child.permissions, ['view', 'editName', 'guardians'])
      assert.equal(child.bornOn, undefined)
      assert.equal(child.supervised, false)
      const unknown = await post(dad, F + '/children', { displayName: 'Tanpa Tanggal' }, 201)
      assert.equal(unknown.ageCategory, 'unknown')
      const [{ n }] = await query('select count(*)::int n from rk.accounts a join rk.members m on m.profile_id=a.profile_id where m.id=$1', [childId])
      assert.equal(n, 0, 'tanpa akun dan tanpa sesi')
      assert.equal((await get(mom, F + '/children')).items.length, 2)
      assert.equal((await get(aunt, F + '/children')).items.length, 0, 'anggota biasa tidak melihat anak')
      await detail(aunt, childId, 404)
      await detail(outsider, childId, 404)
      await get(outsider, F + '/children', 404)
      await get(outsider, X + '/children/' + childId, 404)
      const list = await get(mom, F + '/children?limit=1')
      assert.equal(list.items.length, 1)
      assert.equal((await get(mom, F + '/children?cursor=' + list.nextCursor + '&limit=1')).items.length, 1)
      await get(mom, F + '/children?cursor=' + list.nextCursor + 'x', 400)
      await get(mom, F + '/children?cursor=x.y', 400)
      for (const m of (await get(aunt, F + '/members')).items) assert.deepEqual(Object.keys(m).sort(), ['displayName', 'id'])
    })

    await t.test('wali hanya lahir dari verifikasi eksplisit, bukan dari peran atau hubungan', async () => {
      // Owner dan Admin yang bukan wali tidak mengelola akun anak.
      const body = { username: U1, pin: '482915' }
      for (const user of [mom, dad, aunt, grandpa]) await reauth(user)
      await post(mom, F + '/children/' + childId + '/account', body, 403)
      await post(dad, F + '/children/' + childId + '/account', body, 403)
      await put(mom, F + '/children/' + childId + '/account/pin', { pin: '739104' }, 403)
      await del(dad, F + '/children/' + childId + '/account', 403)
      await put(dad, F + '/children/' + childId, { bornOn: born(8) }, 403)
      // Aturan pengajuan dan persetujuan dua pihak.
      await put(aunt, gUrl(childId, auntId), req, 404)
      for (const bad of [{ ...req, confirmed: false }, { ...req, setsAge: true }, { ...req, proof: 'surat' }, confirmed, { ...req, step: 'setuju' }])
        await put(mom, gUrl(childId, dadId), bad, 400)
      await put(mom, gUrl(childId, childId), req, 404)
      await query('update rk.sessions set reauth_at=null where id=(select s.id from rk.sessions s join rk.accounts a on a.id=s.account_id where a.profile_id=$1 limit 1)', [mom.profileId])
      const response = await call('PUT', gUrl(childId, dadId), { body: req, headers: bearer(mom), expected: 403 })
      assert.equal(response.data.code, 'REAUTH_REQUIRED')
      await reauth(mom)
      // Admin boleh mengajukan dirinya, tetapi tidak menyetujuinya. Pengajuan belum memberi wewenang.
      await put(dad, gUrl(childId, dadId), req, 204)
      await put(dad, gUrl(childId, dadId), req, 204)
      const pending = await detail(mom)
      assert.deepEqual(pending.guardians.map(g => [g.id, g.status, g.canApprove]), [[dadId, 'pending', true]])
      assert.equal(pending.supervised, false)
      await put(dad, gUrl(childId, dadId), appr, 403)
      await put(aunt, gUrl(childId, dadId), appr, 404)
      await post(dad, F + '/children/' + childId + '/account', { username: U1, pin: '482915' }, 403)
      await put(mom, gUrl(childId, dadId), appr, 204)
      await put(mom, gUrl(childId, dadId), appr, 204)
      // Owner juga tidak menyetujui pengajuannya sendiri. Tanpa pihak lain, pengajuan tetap menunggu.
      const solo = await post(mom, F + '/children', { displayName: 'Anak Solo', bornOn: born(4) }, 201)
      await put(mom, gUrl(solo.id, momId), req, 204)
      await put(mom, gUrl(solo.id, momId), appr, 403)
      assert.equal((await detail(mom, solo.id)).supervised, false)
      await put(dad, gUrl(solo.id, dadId), req, 204)
      await put(dad, gUrl(solo.id, momId), appr, 204)
      assert.equal((await detail(dad, solo.id)).supervised, true)
      const view = await detail(dad)
      assert.equal(view.supervised, true)
      assert.equal(view.bornOn, born(8))
      assert.deepEqual(view.guardians.map(g => [g.id, g.status]), [[dadId, 'verified']])
      assert.equal((await detail(mom)).bornOn, undefined)
      assert.equal((await get(dad, F + '/children')).items.length, 3)
      // Kakek adalah anggota dan keluarga, tetapi bukan wali.
      await detail(grandpa, childId, 404)
      assert.equal((await get(grandpa, F + '/children')).items.length, 0)
    })

    await t.test('aktivasi: wali sah, verifikasi ulang, PIN lemah, hash dan tanpa kebocoran', async () => {
      const url = F + '/children/' + childId + '/account'
      await query('update rk.sessions set reauth_at=null where id in (select s.id from rk.sessions s join rk.accounts a on a.id=s.account_id where a.profile_id=$1)', [dad.profileId])
      assert.equal((await call('POST', url, { body: { username: U1, pin: '482915' }, headers: bearer(dad), expected: 403 })).data.code, 'REAUTH_REQUIRED')
      await reauth(dad)
      for (const pin of ['123456', '000000', '987654', '111111111111']) assert.equal((await call('POST', url, { body: { username: U1, pin }, headers: bearer(dad), expected: 422 })).data.code, 'PIN_TOO_WEAK')
      for (const pin of ['12345', '1234567890123', 'abcdef', '12 345 6', 482915]) await post(dad, url, { username: U1, pin }, 400)
      await post(dad, url, { username: 'a b', pin: '482915' }, 400)
      const bad = await call('POST', url, { body: { username: U1, pin: '48x915' }, headers: bearer(dad), expected: 400 })
      assert.doesNotMatch(bad.text, /48x915/, 'galat tidak memantulkan PIN')
      const result = await post(dad, url, { username: U1.toUpperCase(), pin: '482915' }, 201)
      assert.equal(result.accountState, 'managed'); assert.equal(result.username, U1)
      assert.doesNotMatch(JSON.stringify(result), /482915|scrypt|secret/)
      const ident = await rawIdentity(U1)
      assert.match(ident.secret_hash, /^scrypt\$131072\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$/)
      assert.ok(!ident.secret_hash.includes('482915'))
      await post(dad, url, { username: 'anak.lain', pin: '482915' }, 409)
      const other = await post(mom, F + '/children', { displayName: 'Kakak Uji', bornOn: born(12) }, 201)
      await vouch(other.id, dad)
      assert.equal((await call('POST', F + '/children/' + other.id + '/account', { body: { username: U1.toUpperCase(), pin: '482915' }, headers: bearer(dad), expected: 409 })).data.code, 'USERNAME_TAKEN')
      const ext = await make(mom, 'Besar', 'extended')
      const extChild = await post(mom, 'spaces/' + ext.id + '/children', { displayName: 'Anak Besar', bornOn: born(6) }, 201)
      await post(mom, 'spaces/' + ext.id + '/children/' + extChild.id + '/account', { username: 'anak.besar', pin: '482915' }, 403)
    })

    await t.test('masuk dengan PIN: benar, salah, pesan sama, kunci dan pembatas laju', async () => {
      const wrongUser = await login('tidak.ada', '482915', 401)
      const wrongPin = await login(U1, '111112', 401)
      assert.deepEqual(wrongUser.data.code, wrongPin.data.code)
      assert.deepEqual(Object.keys(wrongPin.data).sort(), Object.keys(wrongUser.data).sort())
      const ok = await login(U1, '482915', 200)
      session = ok.data
      assert.equal(typeof session.accessToken, 'string')
      assert.ok(cookieOf(ok, 'rk_refresh') && cookieOf(ok, 'rk_csrf'))
      const me = await get(session, 'me')
      assert.equal(me.accountKind, 'managed'); assert.equal(me.pinChangeRequired, true); assert.equal(me.id, ok.data.profileId)
      assert.equal(me.activeSpace.kind, 'personal')
      // Akun kelolaan hanya membaca keluarganya.
      assert.equal((await get(session, F)).membership.role, 'member')
      await post(session, 'spaces', { label: 'X', zone, kind: 'core' }, 403)
      await post(session, 'join-requests', { token: 'a'.repeat(64) }, 403)
      await post(session, F + '/leave', undefined, 403)
      await post(session, F + '/invites', undefined, 403)
      await get(session, F + '/children', 404)
      await post(session, F + '/children', { displayName: 'X' }, 403)
      await put(session, F + '/members/' + dadId + '/role', { role: 'member' }, 403)
      await del(session, 'me/account', 403)
      await call('POST', 'me/reauth', { body: { password }, headers: bearer(session), expected: 403 })
      assert.equal((await get(session, 'me/identities')).items?.length ?? 0, 0)
      // Lima kegagalan mengunci, bahkan untuk PIN yang benar.
      for (let n = 0; n < 4; n++) await login(U1, '222333', 401)
      await login(U1, '482915', 200)
      for (let n = 0; n < 5; n++) await login(U1, '222333', 401)
      await login(U1, '482915', 401)
      await query("update rk.identities set pin_locked_until=clock_timestamp()-interval '1 second' where subject=$1", [U1])
      await login(U1, '482915', 200)
      freeLimits = false
      const flood = []
      for (let n = 0; n < 10; n++) flood.push((await call('POST', 'auth/child', { body: { username: 'flood.user', pin: '222333' } })).status)
      assert.ok(flood.includes(429), 'pembatas laju per username: ' + flood)
      const limited = await call('POST', 'auth/child', { body: { username: 'flood.user', pin: '222333' } })
      assert.ok(Number(limited.headers.get('retry-after')) > 0)
      freeLimits = true
    })

    await t.test('PIN sendiri: PIN lama wajib, PIN lemah ditolak, sesi lain berakhir', async () => {
      const second = (await login(U1, '482915', 200)).data
      const change = (current, next, status) => put(session, 'me/pin', { currentPin: current, newPin: next }, status)
      await change('999111', '739104', 403)
      await change('482915', '482915', 422)
      await change('482915', '123456', 422)
      await change('482915', '12345', 400)
      await change('482915', '739104', 204)
      await get(second, 'me', 401)
      await get(session, 'me', 200)
      await login(U1, '482915', 401)
      await login(U1, '739104', 200)
      assert.equal((await get(session, 'me')).pinChangeRequired, false)
      await put(dad, 'me/pin', { currentPin: '482915', newPin: '739104' }, 403)
    })

    await t.test('reset PIN: hanya wali sah, sesi anak berakhir, wali tidak mendapat sesi dan diary', async () => {
      const url = F + '/children/' + childId + '/account/pin'
      await put(mom, url, { pin: '591826' }, 403)
      await put(outsider, url, { pin: '591826' }, 404)
      await put(outsider, X + '/children/' + childId + '/account/pin', { pin: '591826' }, 404)
      await put(aunt, url, { pin: '591826' }, 404)
      await put(dad, url, { pin: '111111' }, 422)
      const before = await login(U1, '739104', 200)
      const reset = await call('PUT', url, { body: { pin: '591826' }, headers: bearer(dad), expected: 200 })
      assert.equal(reset.cookies.length, 0, 'wali tidak menerima cookie sesi')
      assert.doesNotMatch(reset.text, /591826|scrypt/)
      assert.equal(reset.data.pinChangeRequired, true)
      await get(before.data, 'me', 401)
      await get(session, 'me', 401)
      await login(U1, '739104', 401)
      const fresh = await login(U1, '591826', 200)
      assert.equal((await get(fresh.data, 'me')).pinChangeRequired, true)
      session = fresh.data
      // Diary privat anak (fiktif) tetap tertutup untuk wali, Owner dan Admin.
      const [{ pid }] = await query('select profile_id pid from rk.members where id=$1', [childId])
      const [{ id: journal }] = await query("insert into rk.journals(author_id,kind,local_day,body_cipher) values($1,'diary',current_date,'\\x6669') returning id", [pid])
      const readAs = async (profile, space) => count(`select count(*) from (select set_config('rk.profile_id',$1,true),set_config('rk.space_id',$2,true)) s
        cross join lateral rk.read_journal($3)`, [profile, space, journal])
      for (const u of [dad, mom, aunt, outsider]) assert.equal(await readAs(u.profileId, family.id), 0)
      assert.equal(await readAs(pid, ''), 0)
      assert.doesNotMatch(JSON.stringify(await detail(dad)), /journal|diary|body_cipher|health|drive/i)
    })

    await t.test('mencabut wali dan keanggotaan berlaku pada permintaan berikutnya', async () => {
      const guardUrl = F + '/children/' + childId + '/guardians/'
      await vouch(childId, mom)
      await del(dad, guardUrl + momId, 403)
      await del(aunt, guardUrl + dadId, 404)
      await del(mom, guardUrl + dadId, 204)
      const asManager = await detail(dad)
      assert.equal(asManager.bornOn, undefined, 'Admin yang bukan lagi wali tidak melihat tanggal lahir')
      assert.equal(asManager.guardians.some(g => g.id === dadId), false)
      await put(dad, F + '/children/' + childId + '/account/pin', { pin: '591826' }, 403)
      await get(session, 'me', 200)
      await del(mom, guardUrl + momId, 204)
      await get(session, 'me', 401)
      await login(U1, '591826', 401)
      await del(mom, guardUrl + momId, 404)
      await vouch(childId, dad)
      await login(U1, '591826', 200)
      // Dikeluarkan dari keluarga: ID baru tidak mewarisi wali.
      await del(mom, F + '/members/' + dadId)
      await detail(dad, childId, 404)
      await login(U1, '591826', 401)
      const again = await enroll(dad)
      assert.notEqual(again, dadId)
      await detail(dad, childId, 404)
      // Anggota biasa tidak dapat mengajukan dirinya. Owner mengajukan untuknya, tetapi tanpa pihak ketiga tetap menunggu.
      await put(dad, guardUrl + again, req, 404)
      await put(mom, guardUrl + again, req, 204)
      await put(mom, guardUrl + again, appr, 403)
      await login(U1, '591826', 401)
      await del(mom, guardUrl + again)
      await put(mom, F + '/members/' + again + '/role', { role: 'admin' })
      await vouch(childId, dad)
      await login(U1, '591826', 200)
    })

    await t.test('usia: batas 18 tahun dan tanggal lahir tidak diketahui', async () => {
      const guardianRow = (await query('select m.id from rk.members m where m.space_id=$1 and m.profile_id=$2 and m.left_at is null', [family.id, dad.profileId]))[0].id
      const [{ pid }] = await query('select profile_id pid from rk.members where id=$1', [childId])
      const set = async (offset, expected) => {
        await query("update rk.profiles set born_on=(((clock_timestamp() at time zone zone)::date-interval '18 years')::date+$2::int) where id=$1", [pid, offset])
        assert.equal((await detail(mom)).ageCategory, expected, 'offset ' + offset)
      }
      await set(1, 'teen'); await set(0, 'adult'); await set(-30, 'adult')
      await put(dad, F + '/children/' + childId + '/account/pin', { pin: '591826' }, 403)
      await del(dad, F + '/children/' + childId + '/account', 403)
      await put(mom, F + '/children/' + childId, { displayName: 'Dewasa' }, 403)
      await login(U1, '591826', 200)
      await set(1, 'teen')
      await query('update rk.profiles set born_on=null where id=$1', [pid])
      assert.equal((await detail(mom)).ageCategory, 'unknown')
      const [{ n }] = await query("select count(*)::int n from rk.members m join rk.profiles p on p.id=m.profile_id where m.id=$1 and p.born_on is null", [childId])
      assert.equal(n, 1, 'tidak ada tanggal lahir yang dikarang')
      await put(dad, F + '/children/' + childId, { bornOn: born(8) }, 200)
      assert.ok(guardianRow)
    })

    await t.test('menonaktifkan dan mengaktifkan kembali mempertahankan profil dan riwayat', async () => {
      const url = F + '/children/' + childId + '/account'
      const [{ pid }] = await query('select profile_id pid from rk.members where id=$1', [childId])
      const personalBefore = (await query('select id from rk.spaces where personal_owner=$1', [pid]))[0].id
      await del(dad, url)
      await get(session, 'me', 401)
      await login(U1, '591826', 401)
      assert.equal((await detail(dad)).accountState, 'profileOnly')
      await post(dad, url, { username: U2, pin: '826159' }, 201)
      assert.equal((await query('select count(*)::int n from rk.accounts where profile_id=$1', [pid]))[0].n, 1)
      assert.equal((await query('select id from rk.spaces where personal_owner=$1', [pid]))[0].id, personalBefore)
      assert.equal((await query('select count(*)::int n from rk.profiles where id=$1', [pid]))[0].n, 1)
      await login(U2, '826159', 200)
      await login(U1, '591826', 401)
      await post(mom, F + '/children/' + childId + '/claim', { proof: 'x' }, 404)
    })

    await t.test('isolasi antarkeluarga: anak yang sama atau ID yang ditebak tidak membuka data keluarga lain', async () => {
      const kid = await post(outsider, X + '/children', { displayName: 'Anak Lain', bornOn: born(7) }, 201)
      await detail(mom, kid.id, 404)
      await get(mom, X + '/children/' + kid.id, 404)
      await get(dad, X + '/children', 404)
      await put(dad, X + '/children/' + kid.id + '/guardians/' + dadId, req, 404)
      await put(mom, F + '/children/' + kid.id + '/guardians/' + momId, req, 404)
      assert.equal((await get(outsider, X + '/children')).items.length, 1)
      await detail(outsider, childId, 404)
    })

    await t.test('dua wali mengaktifkan anak yang sama serentak: satu berhasil, tanpa duplikasi', { skip: !live && 'butuh mode commit' }, async () => {
      const kid = await post(mom, F + '/children', { displayName: 'Adik Serentak ' + tag, bornOn: born(5) }, 201)
      await vouch(kid.id, dad); await vouch(kid.id, mom)
      await reauth(mom); await reauth(dad)
      const url = F + '/children/' + kid.id + '/account'
      const statuses = await Promise.all([
        call('POST', url, { headers: bearer(dad), body: { username: 'serentak.' + unique(), pin: '482915' } }),
        call('POST', url, { headers: bearer(mom), body: { username: 'serentak.' + unique(), pin: '482915' } })]).then(r => r.map(x => x.status).sort())
      assert.deepEqual(statuses, [201, 409])
      const [{ pid }] = await query('select profile_id pid from rk.members where id=$1', [kid.id])
      assert.equal((await query('select count(*)::int n from rk.accounts where profile_id=$1', [pid]))[0].n, 1)
      assert.equal((await query('select count(*)::int n from rk.spaces where personal_owner=$1', [pid]))[0].n, 1)
      assert.equal((await query('select count(*)::int n from rk.profiles where display_name=$1', ['Adik Serentak ' + tag]))[0].n, 1)
      const off = await Promise.all([call('DELETE', url, { headers: bearer(dad) }), call('DELETE', url, { headers: bearer(mom) })]).then(r => r.map(x => x.status).sort())
      assert.deepEqual(off, [204, 404])
    })

    await t.test('dua login PIN serentak dan reset PIN serentak tidak membuat 500', { skip: !live && 'butuh mode commit' }, async () => {
      const kid = await post(mom, F + '/children', { displayName: 'Adik Login', bornOn: born(9) }, 201)
      await vouch(kid.id, dad)
      await reauth(dad)
      const name = 'login.' + unique()
      await post(dad, F + '/children/' + kid.id + '/account', { username: name, pin: '482915' }, 201)
      app.get(RateLimiter).slots.clear()
      const results = await Promise.all([1, 2, 3].map(() => call('POST', 'auth/child', { body: { username: name, pin: '482915' } }))).then(r => r.map(x => x.status))
      assert.deepEqual(results, [200, 200, 200])
      const resets = await Promise.all([call('PUT', F + '/children/' + kid.id + '/account/pin', { headers: bearer(dad), body: { pin: '591826' } }),
        call('PUT', F + '/children/' + kid.id + '/account/pin', { headers: bearer(dad), body: { pin: '826159' } })]).then(r => r.map(x => x.status))
      assert.ok(resets.every(s => s === 200), resets.join())
      assert.equal((await login(name, '482915', 401)).status, 401)
    })


    const kidOf = async (age, label) => {
      const kid = await post(mom, F + '/children', { displayName: label + ' ' + tag, bornOn: born(age) }, 201)
      await vouch(kid.id, dad); await reauth(dad)
      const uname = label.toLowerCase() + '.' + tag
      await post(dad, F + '/children/' + kid.id + '/account', { username: uname, pin: '482915' }, 201)
      const session = (await login(uname, '482915', 200)).data
      const [{ pid }] = await query('select profile_id pid from rk.members where id=$1', [kid.id])
      return { id: kid.id, uname, session, pid }
    }
    const mailFor = label => label + '.' + tag + '@example.test'
    const convert = (kid, email, extra = {}, expected = 202) => call('POST', 'me/conversion', { headers: bearer(kid.session), expected,
      body: { email, password, confirmPassword: password, pin: '482915', ...extra } })
    const codeFor = async email => { await new Promise(r => setTimeout(r, 80)); return sent.get(email)?.at(-1) }
    const finish = (kid, email, key, code, expected = 200) => call('POST', 'me/conversion/verify', { headers: bearer(kid.session), expected, body: { email, verificationKey: key, code } })

    const openGate = () => query(`CREATE OR REPLACE FUNCTION rk.conversion_enabled() RETURNS boolean LANGUAGE plpgsql
      SET search_path=pg_catalog,rk,pg_temp AS $$ BEGIN RETURN true; END $$`)
    const closedOnly = live && 'gerbang konversi hanya dapat dibuka dalam transaksi uji yang dibatalkan'

    await t.test('konversi diblokir (D-44): PIN hasil reset wali tidak dapat dipakai mengambil alih akun anak', async () => {
      const kid = await kidOf(15, 'Blokir')
      await reauth(dad)
      await put(dad, F + '/children/' + kid.id + '/account/pin', { pin: '591826' })
      const asChild = (await login(kid.uname, '591826', 200)).data
      assert.equal(asChild.profileId, kid.pid, 'wali memperoleh sesi anak')
      const attempt = await call('POST', 'me/conversion', { headers: bearer(asChild), expected: 403,
        body: { email: mailFor('wali'), password, confirmPassword: password, pin: '591826' } })
      assert.equal(attempt.data.code, 'CONVERSION_BLOCKED')
      const verify = await call('POST', 'me/conversion/verify', { headers: bearer(asChild), expected: 403,
        body: { email: mailFor('wali'), verificationKey: 'a'.repeat(64), code: '123456' } })
      assert.equal(verify.data.code, 'CONVERSION_BLOCKED')
      await reauth(dad)
      assert.equal((await call('PUT', F + '/children/' + kid.id + '/conversion', { headers: bearer(dad), body: { decision: 'approve' }, expected: 403 })).data.code, 'CONVERSION_BLOCKED')
      assert.equal((await get(asChild, 'me')).conversionStatus, undefined)
      assert.equal((await detail(dad, kid.id)).conversion, 'none')
      assert.equal((await query('select count(*)::int n from rk.accounts where profile_id=$1 and managed', [kid.pid]))[0].n, 1)
    })

    await t.test('konversi 13-17: email dibuktikan, wali sah menyetujui, kredensial lama dicabut, profil dan riwayat tetap', { skip: closedOnly }, async () => {
      await openGate() // hanya dalam transaksi uji yang dibatalkan
      const kid = await kidOf(15, 'Remaja'), email = mailFor('remaja')
      await convert(kid, email, { pin: '999111' }, 403)
      await convert(kid, email, { confirmPassword: password + 'x' }, 400)
      await convert(kid, email, { password: 'pendek', confirmPassword: 'pendek' }, 400)
      const started = await convert(kid, email)
      assert.match(started.data.verificationKey, /^[a-f0-9]{64}$/)
      const code = await codeFor(email)
      assert.match(code, /^[0-9]{6}$/)
      await finish(kid, email, started.data.verificationKey, code === '000000' ? '000001' : '000000', 400)
      await finish(kid, email, 'a'.repeat(64), code, 400)
      const awaiting = await finish(kid, email, started.data.verificationKey, code)
      assert.equal(awaiting.data.status, 'awaitingGuardian')
      assert.equal((await get(kid.session, 'me')).conversionStatus, 'awaitingGuardian')
      assert.equal((await get(kid.session, 'me')).accountKind, 'managed', 'belum mandiri sebelum wali menyetujui')
      // Hanya wali sah yang menyetujui, dengan verifikasi ulang.
      await put(mom, F + '/children/' + kid.id + '/conversion', { decision: 'approve' }, 403)
      await put(aunt, F + '/children/' + kid.id + '/conversion', { decision: 'approve' }, 404)
      await query('update rk.sessions set reauth_at=null where id in (select s.id from rk.sessions s join rk.accounts a on a.id=s.account_id where a.profile_id=$1)', [dad.profileId])
      assert.equal((await call('PUT', F + '/children/' + kid.id + '/conversion', { body: { decision: 'approve' }, headers: bearer(dad), expected: 403 })).data.code, 'REAUTH_REQUIRED')
      await reauth(dad)
      await put(dad, F + '/children/' + kid.id + '/conversion', { decision: 'selesai' }, 400)
      const done = await put(dad, F + '/children/' + kid.id + '/conversion', { decision: 'approve' })
      assert.equal(done.accountState, 'independent'); assert.deepEqual(done.permissions, ['view', 'guardians'])
      await get(kid.session, 'me', 401)
      await login(kid.uname, '482915', 401)
      const signedIn = await call('POST', 'auth/login', { body: { email, password }, expected: 200 })
      assert.equal(signedIn.data.profileId, kid.pid, 'profil yang sama')
      const me = await get(signedIn.data, 'me')
      assert.equal(me.accountKind, 'independent'); assert.equal(me.ageCategory, 'teen')
      assert.equal((await query('select count(*)::int n from rk.profiles where id=$1', [kid.pid]))[0].n, 1)
      assert.equal((await query('select count(*)::int n from rk.spaces where personal_owner=$1', [kid.pid]))[0].n, 1)
      assert.equal((await query('select count(*)::int n from rk.members where profile_id=$1 and left_at is null', [kid.pid]))[0].n, 2)
      assert.equal((await query("select count(*)::int n from rk.identities i join rk.accounts a on a.id=i.account_id where a.profile_id=$1 and i.provider='username'", [kid.pid]))[0].n, 0)
      // Wali tidak dapat mengatur ulang kredensial akun mandiri atau mengubah profilnya.
      await reauth(dad)
      await put(dad, F + '/children/' + kid.id + '/account/pin', { pin: '591826' }, 404)
      await del(dad, F + '/children/' + kid.id + '/account', 404)
      await put(dad, F + '/children/' + kid.id, { displayName: 'Dirubah' }, 403)
      await put(dad, F + '/children/' + kid.id + '/conversion', { decision: 'approve' }, 404)
    })

    await t.test('konversi 18 tahun ke atas tanpa persetujuan wali, sesi dan cookie berakhir', { skip: closedOnly }, async () => {
      await openGate() // hanya dalam transaksi uji yang dibatalkan
      const kid = await kidOf(17, 'Dewasa'), email = mailFor('dewasa')
      await query('update rk.profiles set born_on=((current_date - interval \'18 years\')::date) where id=$1', [kid.pid])
      const started = await convert(kid, email)
      const done = await finish(kid, email, started.data.verificationKey, await codeFor(email))
      assert.equal(done.data.status, 'completed')
      assert.ok(done.cookies.some(c => /rk_refresh=;/.test(c)), 'cookie sesi dibersihkan')
      await get(kid.session, 'me', 401)
      await login(kid.uname, '482915', 401)
      assert.equal((await call('POST', 'auth/login', { body: { email, password }, expected: 200 })).data.profileId, kid.pid)
      await reauth(dad)
      await put(dad, F + '/children/' + kid.id + '/account/pin', { pin: '591826' }, 403)
    })

    await t.test('batas usia, email terdaftar tidak digabung dan permintaan baru menggantikan yang lama', { skip: closedOnly }, async () => {
      await openGate() // hanya dalam transaksi uji yang dibatalkan
      const young = await kidOf(10, 'Kecil')
      assert.equal((await convert(young, mailFor('kecil'), {}, 422)).data.code, 'CONVERSION_AGE')
      const unknown = await kidOf(15, 'Samar')
      await query('update rk.profiles set born_on=null where id=$1', [unknown.pid])
      assert.equal((await convert(unknown, mailFor('samar'), {}, 422)).data.code, 'CONVERSION_AGE')
      const kid = await kidOf(16, 'Ganti')
      // Alamat yang sudah dipakai dijawab sama dan tidak dikirimi apa pun.
      const before = sent.get(dad.email)?.length ?? 0
      const taken = await convert(kid, dad.email)
      assert.match(taken.data.verificationKey, /^[a-f0-9]{64}$/)
      await new Promise(r => setTimeout(r, 100))
      assert.equal(sent.get(dad.email)?.length ?? 0, before, 'tidak ada email ke alamat yang sudah terdaftar')
      assert.equal((await query("select count(*)::int n from rk.identities where provider='email' and subject like 'pending:%' and account_id=(select id from rk.accounts where profile_id=$1)", [kid.pid]))[0].n, 0)
      const first = await convert(kid, mailFor('satu')), firstCode = await codeFor(mailFor('satu'))
      const second = await convert(kid, mailFor('dua'))
      await finish(kid, mailFor('satu'), first.data.verificationKey, firstCode, 400)
      assert.equal((await query("select count(*)::int n from rk.identities where provider='email' and subject like 'pending:%' and account_id=(select id from rk.accounts where profile_id=$1)", [kid.pid]))[0].n, 1)
      assert.equal((await finish(kid, mailFor('dua'), second.data.verificationKey, await codeFor(mailFor('dua')))).data.status, 'awaitingGuardian')
      await post(mom, F + '/children/' + kid.id + '/claim', { proof: 'saya pemiliknya' }, 404)
    })


    await t.test('wali deklaratif (D-39) dan pembatasan di bawah 18 tahun (D-43) lewat API', async () => {
      const solo = await createUser(), uid = unique()
      const fam = await make(solo, 'Keluarga Tunggal ' + uid)
      const FS = 'spaces/' + fam.id, soloId = await mid(solo, FS)
      await reauth(solo)
      const kid = await post(solo, FS + '/children', { displayName: 'Anak Tunggal ' + uid, bornOn: born(6) }, 201)
      assert.equal(kid.canDeclare, true)
      const url = FS + '/children/' + kid.id + '/guardians/' + soloId
      const declare = { step: 'declare', confirmed: true, responsibility: true, setsAge: false }
      await put(solo, url, { ...declare, responsibility: undefined }, 400)
      await put(solo, url, { step: 'request', confirmed: true, responsibility: true, setsAge: false }, 400)
      await put(solo, url, declare, 204)
      const view = await get(solo, FS + '/children/' + kid.id)
      assert.deepEqual(view.guardians.map(g => g.status), ['declarative'])
      assert.equal(view.supervised, true); assert.ok(!view.permissions.includes('conversion'))
      await put(solo, url, declare, 409)
      await put(solo, url, { step: 'approve', confirmed: true, setsAge: false }, 409)
      const name = 'tunggal.' + uid
      await post(solo, FS + '/children/' + kid.id + '/account', { username: name, pin: '482915' }, 201)
      await put(solo, FS + '/children/' + kid.id + '/account/pin', { pin: '591826' })
      assert.ok((await login(name, '591826', 200)).data.accessToken)
      // Admin ditambahkan kemudian tidak menaikkan status secara otomatis dan keluarga tidak lagi memenuhi syarat untuk anak lain.
      const extra = await post(solo, FS + '/children', { displayName: 'Anak Lain ' + uid, bornOn: born(4) }, 201)
      await query("insert into rk.members(space_id,profile_id,role) select $1,$2,'admin'", [fam.id, (await get(dad, 'me')).id])
      assert.equal((await get(solo, FS + '/children/' + extra.id)).canDeclare, false)
      assert.equal((await get(solo, FS + '/children/' + kid.id)).guardians[0].status, 'declarative')
      // Di bawah 18 tahun atau tanggal lahir tidak diketahui: tidak dapat membuat keluarga.
      const teen = await createUser(), unknown = await createUser()
      await query('update rk.profiles set born_on=$2 where id=$1', [teen.profileId, born(15)])
      await query('update rk.profiles set born_on=null where id=$1', [unknown.profileId])
      for (const who of [teen, unknown]) await post(who, 'spaces', { label: 'Tidak boleh', zone, kind: 'core' }, 403)
      await post(teen, 'spaces', { label: 'Tidak boleh', zone, kind: 'extended' }, 403)
      const tid = await (async () => { const inv = await post(solo, FS + '/invites', undefined, 201)
        const j = await post(teen, 'join-requests', { token: inv.token }, 202)
        await put(solo, 'spaces/' + j.spaceId + '/join-requests/' + j.id + '/decision', { decision: 'approved' })
        return mid(teen, FS) })()
      await put(solo, FS + '/members/' + tid + '/role', { role: 'admin' }, 422)
      assert.equal((await get(teen, FS)).membership.role, 'member')
    })

    await t.test('tidak ada rute diary, jurnal, mood atau refleksi yang dapat dijangkau sesi login (D-40)', async () => {
      await get(mom,'me/diaries',403)
      for (const path of ['diary', 'diaries', 'journals', 'journals/' + randomUUID(), 'mood', 'reflections', 'spaces/' + family.id + '/diary', 'me/vault'])
        assert.equal((await call('GET', path, { headers: bearer(mom) })).status, 404, path)
    })

    await t.test('KETERBATASAN DIKETAHUI (D-35, D-40): PIN hasil reset wali dapat dipakai masuk sebagai anak', async () => {
      const kid = await kidOf(9, 'Reset')
      // Simulate an existing encrypted vault from a prior implementation, never enroll through a bypass.
      const {createVault}=await import('../dist/vault-crypto.js')
      const {record}=createVault(kid.pid,randomUUID(),false)
      await query('insert into rk.vaults(profile_id,salt,wrapped_by_passphrase) values($1,$2,$3)',[kid.pid,record.salt,record.wrappedByPassphrase])
      await query(`insert into rk.vault_sessions select s.id,a.id,$2,now()+interval '5 minutes'
        from rk.accounts a join rk.sessions s on s.account_id=a.id where a.profile_id=$1 and s.revoked_at is null`,[kid.pid,Buffer.alloc(60)])
      const unlocked=()=>count('select count(*) from rk.vault_sessions v join rk.accounts a on a.id=v.account_id where a.profile_id=$1',[kid.pid])
      assert.ok(await unlocked()>0)
      const entryId=randomUUID()
      const {encryptEntry}=await import('../dist/vault-crypto.js')
      const ciphertext=encryptEntry(kid.pid,entryId,1,randomBytes(32),randomUUID())
      const [{id:journal}]=await query("insert into rk.journals(id,author_id,kind,local_day,body_cipher) values($1,$2,'diary',current_date,$3) returning id",[entryId,kid.pid,ciphertext])
      await reauth(dad)
      await put(dad, F + '/children/' + kid.id + '/account/pin', { pin: '591826' })
      // Wali yang menentukan PIN dapat membuat sesi anak. Itu sesi milik profil penulis diary.
      const asChild = await login(kid.uname, '591826', 200)
      assert.equal(asChild.data.profileId, kid.pid)
      assert.equal(await unlocked(),0)
      assert.equal(await count('select count(*) from rk.vaults where profile_id=$1 and wrapped_by_passphrase=$2',[kid.pid,record.wrappedByPassphrase]),1)
      for(const op of ['open','create','check']){
        await call('POST','me/vault/'+op,{headers:bearer(asChild.data),body:{challenge:randomUUID(),wrapVersion:1,signature:'a'.repeat(128),...(op==='create'?{publicKey:'04'+'a'.repeat(128),salt:'b'.repeat(32),pass:'c'.repeat(184)}:{})},expected:403})
      }
      await get(asChild.data,'me/diaries',403)
      for(const path of ['me/moods','me/diary-drafts/'+family.id,'me/diary-recipient-key',
        'spaces/'+family.id+'/shared/diaries','me/consents/reflection'])
        await get(asChild.data,path,403)
      await call("POST","me/vault",{headers:bearer(asChild.data),body:{purpose:'create'},expected:403})
      await call("POST","me/vault",{headers:bearer(dad),body:{purpose:'open',profileId:kid.pid},expected:400})
      await query("select set_config('rk.profile_id',$1,true)", [kid.pid])
      const visible = await count(`select count(*) from (select set_config('rk.profile_id',$1,true),set_config('rk.space_id','',true)) s cross join lateral rk.read_journal($2)`, [kid.pid, journal])
      assert.equal(visible, 0, '012 menutup pembacaan lama setelah reset PIN')
    })
  } finally {
    if (runner.isTransactionActive) await runner.rollbackTransaction()
    await runner.release()
    await app.close()
    await owner.destroy()
  }
})
