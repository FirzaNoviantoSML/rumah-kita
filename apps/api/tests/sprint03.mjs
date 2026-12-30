import 'reflect-metadata'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash, randomUUID } from 'node:crypto'
import { NestFactory } from '@nestjs/core'
import { DataSource } from 'typeorm'
import { AppModule } from '../dist/app.module.js'
import { configureHttp } from '../dist/http.js'
import { dbOptions } from '../dist/database.js'
import { VerificationMail } from '../dist/auth/mail.js'
import { Sessions } from '../dist/auth/sessions.js'
import { OAuthService } from '../dist/auth/oauth.service.js'

const unique = () => randomUUID().slice(0, 8)
const address = () => 'u' + unique() + '@example.test'
const password = 'kata sandi untuk uji lokal'
const newPassword = 'kata sandi baru untuk uji'
const onboarding = { displayName: 'Dina', bornOn: '1994-10-20', layout: 'adult', zone: 'Asia/Jakarta', hideName: false }
const sha = value => createHash('sha256').update(value).digest('hex')
const macUa = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
const winUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
const androidUa = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36'

test('Sprint 03 • pemulihan, sesi perangkat, penyedia dan identitas', async t => {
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
      const text = await response.text()
      let data = {}
      try { data = text ? JSON.parse(text) : {} } catch { data = { text } }
      if (expected) assert.equal(response.status, expected, method + ' ' + path + ' → ' + response.status + ' ' + text.slice(0, 160))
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
    const signIn = async (email, ua = winUa) => {
      const response = await call('POST', 'auth/login', { body: { email, password }, headers: { 'user-agent': ua }, expected: 200 })
      return { email, ...response.data, refresh: cookieOf(response, 'rk_refresh'), csrfCookie: cookieOf(response, 'rk_csrf') }
    }
    const refreshWith = (session, expected) => call('POST', 'auth/refresh', { headers: { cookie: session.refresh, 'x-csrf-token': session.csrfToken }, expected })
    const reauth = (session, expected = 200) => call('POST', 'me/reauth', { body: { password }, headers: bearer(session), expected })

    // ---- mock provider walk-through
    async function walk(provider, { persona = 'u' + unique(), email, name = 'Dina Uji', fault = 'none', decision = 'approve', via = 'auth/oauth/start', startBody, headers = {} } = {}) {
      const start = await call('POST', via, { body: { provider, ...startBody }, headers })
      if (start.status !== 200) return { start }
      const url = new URL(start.data.authorizationUrl)
      const params = Object.fromEntries(url.searchParams)
      const authorize = base + 'mock-idp/' + provider + '/authorize'
      const page = await fetch(authorize + url.search)
      assert.equal(page.status, 200)
      assert.match(await page.text(), /Penyedia uji lokal RumahKita/)
      const decide = await fetch(authorize, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ ...params, persona, ...(email ? { email } : {}), name, fault, decision }) })
      let result
      if (provider === 'google') {
        assert.equal(decide.status, 303)
        result = Object.fromEntries(new URL(decide.headers.get('location')).searchParams)
      } else {
        const html = await decide.text()
        result = Object.fromEntries([...html.matchAll(/<input type=hidden name="(\w+)" value="([^"]*)">/g)].map(m => [m[1], m[2]]))
      }
      const binding = cookieOf(start, 'rk_oauth')
      const finish = (finishPath = 'auth/oauth', extra = {}, overrides = {}) =>
        call('POST', finishPath, { body: { provider, code: result.code ?? 'tidak-ada', state: result.state ?? start.data.state, ...overrides },
          headers: { ...(binding ? { cookie: binding } : {}), ...headers, ...extra } })
      return { start, params, result, binding, persona, finish }
    }
    const identityCount = subject => count('SELECT count(*) FROM rk.identities WHERE subject=$1', [subject])

    // ================= Pemulihan kata sandi =================
    await t.test('recovery: jawaban sama untuk alamat terdaftar dan tidak, email hanya untuk yang terdaftar', async () => {
      const user = await createUser()
      const known = await call('POST', 'auth/recovery', { body: { email: user.email }, expected: 202 })
      const stranger = address()
      const unknown = await call('POST', 'auth/recovery', { body: { email: stranger }, expected: 202 })
      assert.deepEqual(known.data, unknown.data)
      assert.equal(known.status, unknown.status)
      assert.deepEqual([...known.headers.keys()].sort(), [...unknown.headers.keys()].sort())
      assert.equal(resets.get(user.email)?.length, 1)
      assert.equal(resets.has(stranger), false)
      assert.match(resets.get(user.email)[0], /^http:\/\/127\.0\.0\.1:3000\/reset#token=[a-f0-9]{64}$/)
      await call('POST', 'auth/recovery', { body: { email: 'bukan-email' }, expected: 400 })
      await call('POST', 'auth/recovery', { body: { email: user.email }, headers: { origin: 'https://example.invalid' }, expected: 403 })
    })
    await t.test('recovery: akun yang belum diverifikasi tidak menerima tautan', async () => {
      const email = address()
      await call('POST', 'auth/register', { body: { displayName: 'Uji', email, password, confirmPassword: password }, expected: 202 })
      await call('POST', 'auth/recovery', { body: { email }, expected: 202 })
      assert.equal(resets.has(email), false)
    })
    await t.test('token hanya tersimpan sebagai hash, berlaku 30 menit dan satu yang aktif', async () => {
      const user = await createUser()
      await call('POST', 'auth/recovery', { body: { email: user.email }, expected: 202 })
      const token = resets.get(user.email)[0].split('=')[1]
      const rows = await query("SELECT token_hash,expires_at-created_at AS lifetime FROM rk.password_resets WHERE identity_id=(SELECT id FROM rk.identities WHERE subject=$1)", [user.email])
      assert.equal(rows.length, 1)
      assert.equal(rows[0].token_hash, sha(token))
      assert.notEqual(rows[0].token_hash, token)
      assert.equal(await count('SELECT count(*) FROM rk.password_resets WHERE token_hash=$1', [token]), 0)
      assert.equal(rows[0].lifetime.minutes, 30)
      // A second request after the cooldown replaces the first token.
      await query("UPDATE rk.password_resets SET created_at=created_at-interval '2 minutes' WHERE identity_id=(SELECT id FROM rk.identities WHERE subject=$1)", [user.email])
      await call('POST', 'auth/recovery', { body: { email: user.email }, expected: 202 })
      const [older, newer] = resets.get(user.email).map(link => link.split('=')[1])
      await call('POST', 'auth/reset', { body: { token: older, password: newPassword, confirmPassword: newPassword }, expected: 400 })
      await call('POST', 'auth/reset', { body: { token: newer, password: newPassword, confirmPassword: newPassword }, expected: 204 })
    })
    await t.test('reset: ganti kata sandi, cabut semua sesi, tanpa sesi baru, data pengguna tidak berubah', async () => {
      const user = await createUser()
      const other = await signIn(user.email)
      const profile = () => query('SELECT p.id,p.display_name,p.born_on,p.onboarding_completed_at,(SELECT count(*) FROM rk.spaces s WHERE s.personal_owner=p.id) AS spaces,(SELECT count(*) FROM rk.members m WHERE m.profile_id=p.id) AS members FROM rk.profiles p WHERE p.id=$1', [user.profileId])
      const before = await profile()
      await call('POST', 'auth/recovery', { body: { email: user.email }, expected: 202 })
      const token = resets.get(user.email)[0].split('=')[1]
      const done = await call('POST', 'auth/reset', { body: { token, password: newPassword, confirmPassword: newPassword }, expected: 204 })
      assert.deepEqual(done.cookies, [], 'reset tidak menerbitkan sesi')
      assert.deepEqual(await profile(), before)
      for (const session of [user, other]) {
        await call('GET', 'me', { headers: bearer(session), expected: 401 })
        await refreshWith(session, 401)
      }
      await call('POST', 'auth/login', { body: { email: user.email, password }, expected: 401 })
      const fresh = await call('POST', 'auth/login', { body: { email: user.email, password: newPassword }, expected: 200 })
      assert.equal((await call('GET', 'me', { headers: bearer(fresh.data), expected: 200 })).data.displayName, 'Dina')
    })
    await t.test('reset: token dipakai ulang, kedaluwarsa, tidak dikenal dan kata sandi tidak cocok ditolak', async () => {
      const user = await createUser()
      await call('POST', 'auth/recovery', { body: { email: user.email }, expected: 202 })
      const token = resets.get(user.email)[0].split('=')[1]
      const reset = (value, extra = {}) => call('POST', 'auth/reset', { body: { token: value, password: newPassword, confirmPassword: newPassword, ...extra } })
      assert.equal((await reset(token, { confirmPassword: newPassword + 'x' })).status, 400)
      assert.equal((await reset(token, { password: 'pendek', confirmPassword: 'pendek' })).status, 400)
      assert.equal((await reset('a'.repeat(64))).status, 400)
      assert.equal((await reset('bukan-token')).status, 400)
      const unknown = await reset('b'.repeat(64))
      assert.equal(unknown.data.code, 'INVALID_TOKEN')
      await query("UPDATE rk.password_resets SET expires_at=clock_timestamp()-interval '1 second' WHERE token_hash=$1", [sha(token)])
      const expired = await reset(token)
      assert.equal(expired.status, 400)
      assert.deepEqual({ ...expired.data, requestId: 0 }, { ...unknown.data, requestId: 0 }, 'kedaluwarsa dan tidak dikenal tampak sama')
      await query("UPDATE rk.password_resets SET expires_at=clock_timestamp()+interval '10 minutes' WHERE token_hash=$1", [sha(token)])
      assert.equal((await reset(token)).status, 204)
      assert.equal((await reset(token)).status, 400, 'sekali pakai')
    })
    await t.test('recovery: jeda 60 detik dan lima permintaan per jam per akun', async () => {
      const user = await createUser()
      await call('POST', 'auth/recovery', { body: { email: user.email }, expected: 202 })
      await call('POST', 'auth/recovery', { body: { email: user.email }, expected: 202 })
      assert.equal(resets.get(user.email).length, 1, 'permintaan dalam jeda tidak mengirim email')
      for (let n = 0; n < 6; n++) {
        await query("UPDATE rk.password_resets SET created_at=created_at-interval '2 minutes' WHERE identity_id=(SELECT id FROM rk.identities WHERE subject=$1)", [user.email])
        await call('POST', 'auth/recovery', { body: { email: user.email }, expected: 202 })
      }
      assert.equal(resets.get(user.email).length, 5)
    })

    // ================= Sesi perangkat dan verifikasi ulang =================
    await t.test('cookie CSRF: terbaca skrip, sama dengan token sesi, dihapus saat keluar', async () => {
      const user = await createUser()
      assert.equal(user.csrfCookie, 'rk_csrf=' + user.csrfToken)
      const response = await call('POST', 'auth/refresh', { headers: { cookie: user.refresh, 'x-csrf-token': user.csrfToken }, expected: 200 })
      const flags = response.cookies.find(c => c.startsWith('rk_csrf='))
      assert.ok(!/HttpOnly/i.test(flags) && /SameSite=Lax/.test(flags) && /Path=\//.test(flags))
      assert.ok(/HttpOnly/.test(response.cookies.find(c => c.startsWith('rk_refresh='))))
      const out = await call('POST', 'auth/logout', { headers: { cookie: cookieOf(response, 'rk_refresh'), 'x-csrf-token': user.csrfToken }, expected: 204 })
      assert.equal(out.cookies.length, 2)
      assert.ok(out.cookies.every(c => /^rk_(refresh|csrf)=;/.test(c) && /Expires=Thu, 01 Jan 1970/.test(c)))
      // Origin and CSRF protections are unchanged by the readable cookie.
      await call('POST', 'auth/refresh', { headers: { cookie: user.refresh + '; ' + user.csrfCookie }, expected: 403 })
      await call('POST', 'auth/refresh', { headers: { cookie: user.refresh, 'x-csrf-token': user.csrfToken, origin: 'https://example.invalid' }, expected: 403 })
    })
    await t.test('daftar sesi: tanda perangkat ini, label kasar tanpa IP, isolasi antarpengguna', async () => {
      const user = await createUser({ ua: macUa })
      const second = await signIn(user.email, winUa)
      const phone = await signIn(user.email, androidUa)
      const stranger = await createUser()
      const list = (await call('GET', 'me/sessions', { headers: bearer(second), expected: 200 })).data.items
      assert.equal(list.length, 3)
      assert.equal(list.filter(item => item.current).length, 1)
      assert.equal(list.find(item => item.current).label, 'Chrome di Windows')
      assert.deepEqual(list.map(item => item.label).sort(), ['Chrome di Android', 'Chrome di Windows', 'Safari di macOS'])
      assert.ok(list.every(item => item.via === 'email' && !JSON.stringify(item).includes('127.0.0.1')))
      assert.ok(list.every(item => Object.keys(item).sort().join() === 'createdAt,current,expiresAt,id,label,lastSeenAt,via'))
      const strangers = (await call('GET', 'me/sessions', { headers: bearer(stranger), expected: 200 })).data.items
      assert.equal(strangers.length, 1)
      assert.ok(strangers.every(item => !list.some(mine => mine.id === item.id)))
      assert.ok(phone.accessToken)
    })
    await t.test('verifikasi ulang: kata sandi salah ditolak, berlaku 5 menit, hanya untuk sesi itu', async () => {
      const user = await createUser()
      const other = await signIn(user.email)
      const wrong = await call('POST', 'me/reauth', { body: { password: 'kata sandi yang salah ya' }, headers: bearer(user), expected: 403 })
      assert.equal(wrong.data.code, 'INVALID_PASSWORD')
      const otherId = (await call('GET', 'me/sessions', { headers: bearer(user), expected: 200 })).data.items.find(item => !item.current).id
      assert.equal((await call('DELETE', 'me/sessions/' + otherId, { headers: bearer(user), expected: 403 })).data.code, 'REAUTH_REQUIRED')
      const ok = await reauth(user)
      const left = new Date(ok.data.reauthenticatedUntil) - Date.now()
      assert.ok(left > 290_000 && left <= 300_000, 'sekitar 5 menit')
      assert.equal((await call('POST', 'me/sessions/logout-others', { headers: bearer(other), expected: 403 })).data.code, 'REAUTH_REQUIRED', 'sesi lain tidak ikut terverifikasi')
      await query("UPDATE rk.sessions SET reauth_at=clock_timestamp()-interval '6 minutes' WHERE account_id=(SELECT id FROM rk.accounts WHERE profile_id=$1)", [user.profileId])
      assert.equal((await call('DELETE', 'me/sessions/' + otherId, { headers: bearer(user), expected: 403 })).data.code, 'REAUTH_REQUIRED', 'lewat 5 menit')
    })
    await t.test('cabut satu sesi, perangkat lain dan semua perangkat', async () => {
      const user = await createUser()
      const b = await signIn(user.email, winUa)
      const c = await signIn(user.email, androidUa)
      const stranger = await createUser()
      await reauth(user)
      const items = (await call('GET', 'me/sessions', { headers: bearer(user), expected: 200 })).data.items
      const idOfB = items.find(item => item.label === 'Chrome di Windows').id
      // Not found for unknown ids and for ids that belong to someone else. Malformed ids are 400.
      const strangerId = (await call('GET', 'me/sessions', { headers: bearer(stranger), expected: 200 })).data.items[0].id
      await call('DELETE', 'me/sessions/' + strangerId, { headers: bearer(user), expected: 404 })
      await call('DELETE', 'me/sessions/' + randomUUID(), { headers: bearer(user), expected: 404 })
      await call('DELETE', 'me/sessions/bukan-uuid', { headers: bearer(user), expected: 400 })
      await call('GET', 'me', { headers: bearer(stranger), expected: 200 })
      await call('DELETE', 'me/sessions/' + idOfB, { headers: bearer(user), expected: 204 })
      await call('GET', 'me', { headers: bearer(b), expected: 401 })
      await refreshWith(b, 401)
      await call('DELETE', 'me/sessions/' + idOfB, { headers: bearer(user), expected: 404 })
      await call('GET', 'me', { headers: bearer(c), expected: 200 })
      const d = await signIn(user.email)
      await call('POST', 'me/sessions/logout-others', { headers: bearer(user), expected: 204 })
      await call('GET', 'me', { headers: bearer(c), expected: 401 })
      await call('GET', 'me', { headers: bearer(d), expected: 401 })
      await call('GET', 'me', { headers: bearer(user), expected: 200 })
      assert.equal((await call('GET', 'me/sessions', { headers: bearer(user), expected: 200 })).data.items.length, 1)
      const all = await call('POST', 'me/sessions/logout-all', { headers: bearer(user), expected: 204 })
      assert.ok(all.cookies.every(c => /Expires=Thu, 01 Jan 1970/.test(c)) && all.cookies.length === 2)
      await call('GET', 'me', { headers: bearer(user), expected: 401 })
      await refreshWith(user, 401)
      await call('GET', 'me', { headers: bearer(stranger), expected: 200 })
    })
    await t.test('mencabut sesi sendiri sama dengan keluar', async () => {
      const user = await createUser()
      const id = (await call('GET', 'me/sessions', { headers: bearer(user), expected: 200 })).data.items[0].id
      const out = await call('DELETE', 'me/sessions/' + id, { headers: bearer(user), expected: 204 })
      assert.equal(out.cookies.length, 2)
      await refreshWith(user, 401)
    })
    await t.test('refresh: token lama tidak dapat dipakai ulang dan batas absolut tidak bergeser', async () => {
      const user = await createUser()
      const before = (await call('GET', 'me/sessions', { headers: bearer(user), expected: 200 })).data.items[0]
      const rotated = await refreshWith(user, 200)
      const next = { ...user, ...rotated.data, refresh: cookieOf(rotated, 'rk_refresh') }
      assert.notEqual(next.refresh, user.refresh)
      await refreshWith(user, 401)
      await refreshWith(user, 401)
      const after = (await call('GET', 'me/sessions', { headers: bearer(next), expected: 200 })).data.items[0]
      assert.equal(after.expiresAt, before.expiresAt)
      assert.equal(after.id, before.id)
      assert.ok(new Date(after.lastSeenAt) >= new Date(before.lastSeenAt))
      const days = (new Date(after.expiresAt) - new Date(after.createdAt)) / 86_400_000
      assert.ok(days > 29.99 && days < 30.01, 'masa berlaku absolut 30 hari')
    })

    // ================= Masuk dengan penyedia (penyedia uji lokal) =================
    await t.test('URL otorisasi: state, nonce dan PKCE sesuai penyedia, tanpa rahasia', async () => {
      const google = await walk('google')
      const url = new URL(google.start.data.authorizationUrl)
      assert.match(google.start.data.state, /^lg\.[a-f0-9]{64}$/)
      assert.equal(url.searchParams.get('state'), google.start.data.state)
      assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
      assert.match(url.searchParams.get('code_challenge'), /^[A-Za-z0-9_-]{43}$/)
      assert.match(url.searchParams.get('nonce'), /^[a-f0-9]{64}$/)
      assert.equal(url.searchParams.get('response_type'), 'code')
      assert.ok(!url.search.includes('secret') && !url.search.includes('verifier'))
      const cookie = google.start.cookies.find(c => c.startsWith('rk_oauth='))
      assert.ok(/HttpOnly/.test(cookie) && /SameSite=Lax/.test(cookie) && /Max-Age=600/.test(cookie))
      const apple = await walk('apple')
      const appleUrl = new URL(apple.start.data.authorizationUrl)
      assert.equal(appleUrl.searchParams.get('response_mode'), 'form_post')
      assert.equal(appleUrl.searchParams.has('code_challenge'), false)
      assert.match(apple.start.data.authorizationUrl, /scope=name%20email/)
      assert.ok(!apple.start.data.authorizationUrl.includes('+'))
      assert.equal(await count('SELECT count(*) FROM rk.oauth_transactions WHERE state_hash=$1', [sha(google.start.data.state)]), 1)
      assert.equal(await count('SELECT count(*) FROM rk.oauth_transactions WHERE state_hash=$1', [google.start.data.state]), 0, 'state tidak disimpan mentah')
      await call('POST', 'auth/oauth/start', { body: { provider: 'facebook' }, expected: 400 })
      await call('POST', 'auth/oauth/start', { body: { provider: 'google' }, headers: { origin: 'https://example.invalid' }, expected: 403 })
    })
    await t.test('Google: akun baru dibuat tepat sekali dan masuk ulang tidak menggandakan', async () => {
      const persona = 'g' + unique()
      const profiles = await count('SELECT count(*) FROM rk.profiles')
      const flow = await walk('google', { persona, email: persona + '@example.test', name: 'Nama Dari Google' })
      const done = await flow.finish()
      assert.equal(done.status, 200)
      assert.deepEqual(Object.keys(done.data).sort(), ['accessToken', 'csrfToken', 'expiresIn', 'profileId'])
      assert.ok(done.cookies.some(c => c.startsWith('rk_refresh=') && /HttpOnly/.test(c)))
      assert.ok(done.cookies.some(c => c.startsWith('rk_oauth=;')), 'cookie pengikat dihapus')
      assert.equal(await count('SELECT count(*) FROM rk.profiles'), profiles + 1)
      const subject = 'mock-google-' + persona
      assert.equal(await identityCount(subject), 1)
      assert.equal(await count("SELECT count(*) FROM rk.spaces s JOIN rk.members m ON m.space_id=s.id JOIN rk.accounts a ON a.profile_id=m.profile_id JOIN rk.identities i ON i.account_id=a.id WHERE i.subject=$1 AND s.kind='personal' AND m.role='owner'", [subject]), 1)
      const me = (await call('GET', 'me', { headers: bearer(done.data), expected: 200 })).data
      assert.equal(me.displayName, 'Nama Dari Google')
      assert.equal(me.onboardingCompleted, false)
      const session = { ...done.data, refresh: cookieOf(done, 'rk_refresh') }
      await refreshWith(session, 200)
      const labels = (await call('GET', 'me/identities', { headers: bearer(done.data), expected: 200 })).data.items
      assert.equal(labels.length, 1)
      assert.deepEqual({ provider: labels[0].provider, label: labels[0].label, canUnlink: labels[0].canUnlink }, { provider: 'google', label: persona[0] + '***@example.test', canUnlink: false })
      // Same provider account again: same profile, nothing new.
      const again = await (await walk('google', { persona, email: persona + '@example.test' })).finish()
      assert.equal(again.data.profileId, done.data.profileId)
      assert.equal(await count('SELECT count(*) FROM rk.profiles'), profiles + 1)
      assert.equal(await identityCount(subject), 1)
      const sessions = (await call('GET', 'me/sessions', { headers: bearer(again.data), expected: 200 })).data.items
      assert.ok(sessions.every(item => item.via === 'google'))
    })
    await t.test('Apple: form_post dialihkan ke halaman web tanpa membuat sesi, lalu ditukar', async () => {
      const persona = 'a' + unique()
      const flow = await walk('apple', { persona, email: persona + '@example.test', name: 'Nama Apple' })
      assert.ok(flow.result.code && flow.result.state)
      const relay = await call('POST', 'auth/oauth/apple/callback', { raw: new URLSearchParams({ code: flow.result.code, state: flow.result.state }).toString(),
        headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://appleid.apple.com' } })
      assert.equal(relay.status, 303)
      assert.deepEqual(relay.cookies, [])
      const location = new URL(relay.headers.get('location'))
      assert.equal(location.origin + location.pathname, 'http://127.0.0.1:3000/oauth/callback')
      assert.equal(location.searchParams.get('provider'), 'apple')
      assert.equal(location.searchParams.get('code'), flow.result.code)
      assert.equal(relay.headers.get('referrer-policy'), 'no-referrer')
      const done = await flow.finish()
      assert.equal(done.status, 200)
      assert.equal((await call('GET', 'me', { headers: bearer(done.data), expected: 200 })).data.displayName, 'Nama Apple')
      const cancelled = await call('POST', 'auth/oauth/apple/callback', { raw: new URLSearchParams({ error: 'user_cancelled_authorize' }).toString(),
        headers: { 'content-type': 'application/x-www-form-urlencoded' } })
      assert.equal(new URL(cancelled.headers.get('location')).searchParams.get('error'), 'access_denied')
      assert.equal(new URL(cancelled.headers.get('location')).searchParams.has('code'), false)
      await call('POST', 'auth/oauth/apple/callback', { raw: new URLSearchParams({ bukan: 'field' }).toString(), headers: { 'content-type': 'application/x-www-form-urlencoded' }, expected: 400 })
    })
    await t.test('email yang sudah dipakai: tidak digabung otomatis, tidak ada data baru', async () => {
      const existing = await createUser()
      const accounts = await count('SELECT count(*) FROM rk.accounts')
      const identities = await count('SELECT count(*) FROM rk.identities')
      const flow = await walk('google', { persona: 'c' + unique(), email: existing.email.toUpperCase() })
      const blocked = await flow.finish()
      assert.equal(blocked.status, 409)
      assert.equal(blocked.data.code, 'OAUTH_LINK_REQUIRED')
      assert.deepEqual(blocked.cookies.filter(c => c.startsWith('rk_refresh') || c.startsWith('rk_csrf')), [])
      assert.equal(await count('SELECT count(*) FROM rk.accounts'), accounts)
      assert.equal(await count('SELECT count(*) FROM rk.identities'), identities)
      assert.equal(await count("SELECT count(*) FROM rk.identities i JOIN rk.accounts a ON a.id=i.account_id WHERE a.profile_id=$1", [existing.profileId]), 1)
    })
    await t.test('transaksi: pengikatan peramban, pemutaran ulang, kedaluwarsa dan state tertukar ditolak', async () => {
      const counts = () => count('SELECT count(*) FROM rk.profiles')
      const before = await counts()
      const flow = await walk('google')
      const noCookie = await call('POST', 'auth/oauth', { body: { provider: 'google', code: flow.result.code, state: flow.result.state } })
      assert.equal(noCookie.status, 400)
      assert.equal(noCookie.data.code, 'OAUTH_FAILED')
      // The failed attempt did not consume the transaction, a different browser's cookie does not match either.
      const other = await walk('google')
      assert.equal((await call('POST', 'auth/oauth', { body: { provider: 'google', code: flow.result.code, state: flow.result.state }, headers: { cookie: other.binding } })).status, 400)
      assert.equal((await flow.finish()).status, 200)
      assert.equal((await flow.finish()).status, 400, 'pemutaran ulang state dan kode')
      const expired = await walk('google')
      await query("UPDATE rk.oauth_transactions SET expires_at=clock_timestamp()-interval '1 second' WHERE state_hash=$1", [sha(expired.start.data.state)])
      assert.equal((await expired.finish()).status, 400)
      const swapped = await walk('apple')
      assert.equal((await swapped.finish('auth/oauth', {}, { provider: 'google' })).status, 400, 'penyedia tertukar')
      const purposeMix = await walk('google', { via: 'auth/oauth/start' })
      assert.equal((await call('POST', 'auth/oauth', { body: { provider: 'google', code: purposeMix.result.code, state: 'kg.' + purposeMix.result.state.slice(3) }, headers: { cookie: purposeMix.binding } })).status, 400, 'tujuan tertukar')
      await call('POST', 'auth/oauth', { body: { provider: 'google', code: 'x', state: 'format-salah' }, headers: { cookie: flow.binding }, expected: 400 })
      assert.equal(await counts(), before + 1, 'hanya satu akun dari seluruh percobaan')
    })
    await t.test('pembatalan dan kegagalan penyedia tidak membuat sesi atau akun', async () => {
      const profiles = await count('SELECT count(*) FROM rk.profiles')
      const denied = await walk('google', { decision: 'deny' })
      assert.equal(denied.result.error, 'access_denied')
      assert.equal(denied.result.code, undefined)
      assert.equal((await denied.finish()).status, 400)
      const down = await (await walk('google', { fault: 'token-error' })).finish()
      assert.equal(down.status, 503)
      assert.equal(down.data.code, 'PROVIDER_UNAVAILABLE')
      assert.equal(await count('SELECT count(*) FROM rk.profiles'), profiles)
    })
    for (const fault of ['expired', 'wrong-audience', 'wrong-issuer', 'bad-signature', 'wrong-nonce', 'alg-none', 'alg-hs256']) {
      await t.test('id_token ditolak: ' + fault, async () => {
        const profiles = await count('SELECT count(*) FROM rk.profiles')
        const persona = 'f' + unique()
        const response = await (await walk(fault === 'wrong-issuer' ? 'apple' : 'google', { persona, fault })).finish()
        assert.equal(response.status, 400)
        assert.equal(response.data.code, 'OAUTH_FAILED')
        assert.ok(!JSON.stringify(response.data).includes(fault), 'alasan tidak bocor ke klien')
        assert.deepEqual(response.cookies.filter(c => c.startsWith('rk_refresh=') && !/Expires/.test(c)), [])
        assert.equal(await count('SELECT count(*) FROM rk.profiles'), profiles)
        assert.equal(await identityCount('mock-google-' + persona) + await identityCount('mock-apple-' + persona), 0)
      })
    }
    await t.test('email penyedia belum terverifikasi ditolak, tanpa email tetap boleh', async () => {
      const profiles = await count('SELECT count(*) FROM rk.profiles')
      const unverified = await (await walk('google', { fault: 'unverified-email' })).finish()
      assert.equal(unverified.status, 422)
      assert.equal(unverified.data.code, 'OAUTH_EMAIL_UNVERIFIED')
      assert.equal(await count('SELECT count(*) FROM rk.profiles'), profiles)
      const quiet = await (await walk('apple', { fault: 'no-email', name: '' })).finish()
      assert.equal(quiet.status, 200)
      assert.equal((await call('GET', 'me', { headers: bearer(quiet.data), expected: 200 })).data.displayName, 'Pengguna')
    })
    await t.test('mode real tanpa kredensial: penyedia nonaktif dan penyedia uji tertutup', async () => {
      process.env.RK_OAUTH_MODE = 'real'
      try {
        const start = await call('POST', 'auth/oauth/start', { body: { provider: 'google' } })
        assert.equal(start.status, 503)
        assert.equal(start.data.code, 'PROVIDER_NOT_CONFIGURED')
        assert.equal((await fetch(base + 'mock-idp/google/authorize?client_id=x')).status, 404)
        assert.equal((await fetch(base + 'mock-idp/google/jwks')).status, 404)
        assert.equal((await fetch(base + 'mock-idp/apple/token', { method: 'POST' })).status, 404)
      } finally { delete process.env.RK_OAUTH_MODE }
      process.env.RK_OAUTH_MODE = 'tidak-ada'
      try { assert.equal((await call('POST', 'auth/oauth/start', { body: { provider: 'google' } })).status, 500) } finally { delete process.env.RK_OAUTH_MODE }
    })
    await t.test('mode real dengan kredensial uji: alamat penyedia resmi dan tanpa rahasia di URL', async () => {
      Object.assign(process.env, { RK_OAUTH_MODE: 'real', GOOGLE_CLIENT_ID: 'id-google-uji.apps.example', GOOGLE_CLIENT_SECRET: 'rahasia-google-uji' })
      try {
        const google = await call('POST', 'auth/oauth/start', { body: { provider: 'google' }, expected: 200 })
        const url = new URL(google.data.authorizationUrl)
        assert.equal(url.origin + url.pathname, 'https://accounts.google.com/o/oauth2/v2/auth')
        assert.equal(url.searchParams.get('client_id'), 'id-google-uji.apps.example')
        assert.equal(url.searchParams.get('redirect_uri'), 'http://127.0.0.1:3000/oauth/callback')
        assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
        assert.ok(!google.data.authorizationUrl.includes('rahasia'))
        assert.equal((await call('POST', 'auth/oauth/start', { body: { provider: 'apple' } })).data.code, 'PROVIDER_NOT_CONFIGURED')
      } finally { for (const key of ['RK_OAUTH_MODE', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']) delete process.env[key] }
    })

    // ================= Penautan dan pemutusan identitas =================
    await t.test('penautan: butuh verifikasi ulang, transaksi terikat sesi, tidak menggabungkan akun lain', async () => {
      const user = await createUser()
      const persona = 'l' + unique()
      const needs = await call('POST', 'me/oauth/start', { body: { provider: 'google', purpose: 'link' }, headers: bearer(user) })
      assert.equal(needs.status, 403)
      assert.equal(needs.data.code, 'REAUTH_REQUIRED')
      await reauth(user)
      const flow = await walk('google', { persona, email: persona + '@example.test', via: 'me/oauth/start', startBody: { purpose: 'link' }, headers: bearer(user) })
      assert.match(flow.start.data.state, /^kg\./)
      // Another signed-in account cannot finish this transaction even with the cookie and code.
      const thief = await createUser()
      await reauth(thief)
      assert.equal((await flow.finish('me/oauth', bearer(thief))).status, 400)
      const done = await flow.finish('me/oauth', bearer(user))
      assert.equal(done.status, 200)
      assert.equal(done.data.purpose, 'link')
      assert.equal(done.data.identity.provider, 'google')
      assert.equal(done.data.identity.canUnlink, true)
      const items = (await call('GET', 'me/identities', { headers: bearer(user), expected: 200 })).data.items
      assert.deepEqual(items.map(item => item.provider).sort(), ['email', 'google'])
      assert.equal(items.find(item => item.provider === 'email').label, user.email[0] + '***@example.test')
      assert.ok(items.every(item => !JSON.stringify(item).includes('mock-google') && !('subject' in item) && !('secretHash' in item)))
      // Signing in with the linked provider reaches the same account, no duplicates.
      const viaGoogle = await (await walk('google', { persona, email: persona + '@example.test' })).finish()
      assert.equal(viaGoogle.data.profileId, user.profileId)
      // The provider account is now taken: the other user cannot link it, the owner cannot link it twice.
      await reauth(thief)
      const taken = await walk('google', { persona, via: 'me/oauth/start', startBody: { purpose: 'link' }, headers: bearer(thief) })
      const conflict = await taken.finish('me/oauth', bearer(thief))
      assert.equal(conflict.status, 409)
      assert.equal(conflict.data.code, 'IDENTITY_IN_USE')
      await reauth(user)
      const twice = await walk('google', { persona: 'm' + unique(), via: 'me/oauth/start', startBody: { purpose: 'link' }, headers: bearer(user) })
      assert.equal((await twice.finish('me/oauth', bearer(user))).status, 409, 'satu akun penyedia per jenis')
      assert.equal(await count("SELECT count(*) FROM rk.identities WHERE provider='google' AND subject=$1", ['mock-google-' + persona]), 1)
    })
    await t.test('pemutusan: butuh verifikasi ulang, metode masuk terakhir dipertahankan', async () => {
      const user = await createUser()
      await reauth(user)
      const persona = 'p' + unique()
      const link = await walk('apple', { persona, via: 'me/oauth/start', startBody: { purpose: 'link' }, headers: bearer(user) })
      await link.finish('me/oauth', bearer(user))
      const items = (await call('GET', 'me/identities', { headers: bearer(user), expected: 200 })).data.items
      const apple = items.find(item => item.provider === 'apple')
      const email = items.find(item => item.provider === 'email')
      await query("UPDATE rk.sessions SET reauth_at=NULL WHERE account_id=(SELECT id FROM rk.accounts WHERE profile_id=$1)", [user.profileId])
      assert.equal((await call('DELETE', 'me/identities/' + apple.id, { headers: bearer(user), expected: 403 })).data.code, 'REAUTH_REQUIRED')
      await reauth(user)
      await call('DELETE', 'me/identities/' + randomUUID(), { headers: bearer(user), expected: 404 })
      await call('DELETE', 'me/identities/bukan-uuid', { headers: bearer(user), expected: 400 })
      await call('DELETE', 'me/identities/' + apple.id, { headers: bearer(user), expected: 204 })
      const last = await call('DELETE', 'me/identities/' + email.id, { headers: bearer(user), expected: 409 })
      assert.equal(last.data.code, 'LAST_LOGIN_METHOD')
      assert.equal(await identityCount('mock-apple-' + persona), 0, 'akun penyedia yang diputus dapat dihubungkan lagi')
      const other = await createUser()
      await reauth(other)
      await call('DELETE', 'me/identities/' + email.id, { headers: bearer(other), expected: 404 })
    })
    await t.test('akun hanya dengan penyedia: sesi sah, verifikasi ulang lewat penyedia, tanpa kata sandi', async () => {
      const persona = 'o' + unique()
      const created = await (await walk('google', { persona, email: persona + '@example.test' })).finish()
      const session = { ...created.data, refresh: cookieOf(created, 'rk_refresh'), csrfCookie: cookieOf(created, 'rk_csrf') }
      const noPassword = await call('POST', 'me/reauth', { body: { password }, headers: bearer(session), expected: 403 })
      assert.equal(noPassword.data.code, 'NO_PASSWORD')
      await call('POST', 'me/sessions/logout-others', { headers: bearer(session), expected: 403 })
      const wrong = await walk('google', { persona: 'x' + unique(), via: 'me/oauth/start', startBody: { purpose: 'reauth' }, headers: bearer(session) })
      assert.equal((await wrong.finish('me/oauth', bearer(session))).status, 403, 'penyedia lain tidak membuktikan kepemilikan')
      const proof = await walk('google', { persona, email: persona + '@example.test', via: 'me/oauth/start', startBody: { purpose: 'reauth' }, headers: bearer(session) })
      assert.match(proof.start.data.state, /^rg\./)
      const ok = await proof.finish('me/oauth', bearer(session))
      assert.equal(ok.status, 200)
      assert.equal(ok.data.purpose, 'reauth')
      await call('POST', 'me/sessions/logout-others', { headers: bearer(session), expected: 204 })
      const last = (await call('GET', 'me/identities', { headers: bearer(session), expected: 200 })).data.items[0]
      assert.equal((await call('DELETE', 'me/identities/' + last.id, { headers: bearer(session), expected: 409 })).data.code, 'LAST_LOGIN_METHOD')
    })

    // ================= Konkurensi (butuh database terpisah dengan commit) =================
    await t.test('dua reset serentak dengan token sama: tepat satu berhasil', { skip: !live && 'butuh RK_TEST_COMMIT=1 pada database *_integration_dev' }, async () => {
      for (let round = 0; round < 3; round++) {
        const user = await createUser()
        await call('POST', 'auth/recovery', { body: { email: user.email }, expected: 202 })
        const token = resets.get(user.email)[0].split('=')[1]
        // At most three password hashes run at once (429 beyond that), so three requests race for one token.
        const results = await Promise.all([newPassword + 'a', newPassword + 'b', newPassword + 'c'].map(value =>
          call('POST', 'auth/reset', { body: { token, password: value, confirmPassword: value } })))
        assert.deepEqual(results.map(r => r.status).sort(), [204, 400, 400])
      }
    })
    await t.test('callback penyedia serentak dengan state sama: tepat satu sesi', { skip: !live && 'butuh RK_TEST_COMMIT=1 pada database *_integration_dev' }, async () => {
      const flow = await walk('google')
      const results = await Promise.all([flow.finish(), flow.finish(), flow.finish()])
      assert.deepEqual(results.map(r => r.status).sort(), [200, 400, 400])
    })
    await t.test('dua akun menautkan akun penyedia yang sama serentak: tepat satu berhasil', { skip: !live && 'butuh RK_TEST_COMMIT=1 pada database *_integration_dev' }, async () => {
      const [a, b] = [await createUser(), await createUser()]
      await Promise.all([reauth(a), reauth(b)])
      const persona = 'r' + unique()
      const flows = await Promise.all([a, b].map(user => walk('google', { persona, via: 'me/oauth/start', startBody: { purpose: 'link' }, headers: bearer(user) })))
      const results = await Promise.all(flows.map((flow, index) => flow.finish('me/oauth', bearer([a, b][index]))))
      assert.deepEqual(results.map(r => r.status).sort(), [200, 409])
      assert.equal(await identityCount('mock-google-' + persona), 1)
    })
    await t.test('dua perangkat menyegarkan serentak dengan cookie sama: satu berhasil, tidak ada 500', { skip: !live && 'butuh RK_TEST_COMMIT=1 pada database *_integration_dev' }, async () => {
      const user = await createUser()
      const results = await Promise.all(Array.from({ length: 8 }, () => refreshWith(user)))
      const statuses = results.map(r => r.status)
      assert.equal(statuses.filter(s => s === 200).length, 1)
      assert.ok(statuses.every(s => s === 200 || s === 401), statuses.join())
    })
  } finally {
    delete process.env.RK_OAUTH_MODE
    if (runner.isTransactionActive) await runner.rollbackTransaction()
    await runner.release()
    await app.close()
    await owner.destroy()
  }
})
