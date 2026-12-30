import 'reflect-metadata'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { NestFactory } from '@nestjs/core'
import { DataSource } from 'typeorm'
import { AppModule } from '../dist/app.module.js'
import { configureHttp } from '../dist/http.js'
import { dbOptions } from '../dist/database.js'
import { VerificationMail } from '../dist/auth/mail.js'
import { Sessions } from '../dist/auth/sessions.js'

const address = () => randomUUID() + '@example.test'
const password = 'kata sandi untuk uji lokal'
const register = email => ({displayName:'  Dini  ',email,password,confirmPassword:password})
const onboarding = {displayName:'Dina',bornOn:'1994-10-20',layout:'senior',zone:'Asia/Makassar',hideName:true}

test('Sprint 02 • regresi HTTP dan PostgreSQL', async t => {
  const owner = await new DataSource(dbOptions('owner')).initialize()
  const runner = owner.createQueryRunner()
  const app = await NestFactory.create(AppModule,{logger:false,abortOnError:false})
  // Normally roll back the entire fixture. Only a dedicated integration database can opt into commits.
  const live = process.env.RK_TEST_COMMIT === '1' && /_integration_dev$/.test(owner.options.database)
  const inbox = new Map()
  const db = app.get(DataSource)
  const query = (sql,args) => runner.query(sql,args)
  try {
    if (!live) {
      await runner.startTransaction()
      // Serialize the shared test connection. Real independent connections are used in commit mode.
      let tail = Promise.resolve()
      db.query = (sql,args) => {
        const result = tail.then(async () => {
          await query('SET LOCAL ROLE "' + dbOptions().username + '"')
          const rows = await query(sql,args)
          await query('RESET ROLE')
          return rows
        })
        tail = result.then(()=>{},()=>{})
        return result
      }
    }
    const origin = app.get(Sessions).origin
    app.get(VerificationMail).deliver = async (email, code) => {
      const messages = inbox.get(email) ?? []
      inbox.set(email,[...messages,code])
    }
    configureHttp(app)
    await app.listen(0,'127.0.0.1')
    const base = await app.getUrl() + '/api/v1/'
    async function call(path,body,headers={},expected=200) {
      const method = path.startsWith('auth/') ? 'POST' : body ? 'PUT' : 'GET'
      const r = await fetch(base+path,{method,headers:{origin,'content-type':'application/json',...headers},
        body:body && JSON.stringify(body)})
      assert.equal(r.headers.get('cache-control'),'no-store')
      if (expected) assert.equal(r.status,expected,method+' '+path+' HTTP '+r.status)
      const text = await r.text()
      if (expected===204) assert.equal(text,'')
      const data = text ? JSON.parse(text) : {}
      if (r.status>=400) assert.deepEqual(Object.keys(data).sort(),['code','message','requestId'])
      const setCookie = r.headers.get('set-cookie') ?? ''
      return {data,status:r.status,setCookie,retryAfter:r.headers.get('retry-after'),auth:{authorization:'Bearer '+data.accessToken},
        cookie:{cookie:setCookie.split(';')[0],'x-csrf-token':data.csrfToken}}
    }
    const signup = async email => {
      const {data,setCookie} = await call('auth/register',register(email),{},202)
      assert.deepEqual(Object.keys(data),['verificationKey'])
      assert.equal(data.verificationKey.length,64)
      assert.equal(setCookie,'')
      return {email,...data}
    }
    const code = pending => inbox.get(pending.email).at(-1)
    const verify = (pending,status=200,value=code(pending)) =>
      call('auth/verify',{...pending,code:value},{},status)
    const email = address()
    const login = (status=200,pw=password,mail=email) => call('auth/login',{email:mail,password:pw},{},status)
    const expire = (mail,fields) => query(`UPDATE rk.email_verifications SET ${fields}
      WHERE identity_id=(SELECT id FROM rk.identities WHERE subject=$1)`,[mail])
    const allowResend = mail => expire(mail,"issued_at=clock_timestamp()-interval '61 seconds'")
    let pending, first, personal, family, second
    await t.test('rollback saat penyimpanan OTP gagal setelah kelima INSERT',async () => {
      const mail=address()
      const probe=async manager=>{
        const count = () => manager.query('SELECT (SELECT count(*) FROM rk.profiles) AS profiles,(SELECT count(*) FROM rk.spaces) AS spaces')
        const before = await count()
        await manager.query('SAVEPOINT signup')
        await assert.rejects(manager.query('SELECT rk.auth_request($1,$2,$3,$4,NULL)',[mail,'Uji','invalid','invalid']),{code:'23502'})
        await manager.query('ROLLBACK TO SAVEPOINT signup')
        assert.deepEqual(await count(),before)
        assert.equal((await manager.query('SELECT FROM rk.identities WHERE subject=$1',[mail])).length,0)
      }
      if (live) await owner.transaction(probe)
      else await probe(runner)
    })
    await t.test('DTO, konfirmasi, origin, duplikat, hash dan satu ruang pribadi',async () => {
      for (const overrides of [{displayName:'  '},{displayName:'a'.repeat(101)},{email:'x'},
        {password:'terlalu pendek',confirmPassword:'terlalu pendek'},{confirmPassword:password+'x'},{role:'owner'}]) {
        await call('auth/register',{...register(email),...overrides},{},400)
      }
      await call('auth/register',register(email),{origin:'https://example.invalid'},403)
      pending = await signup(email)
      await signup(email.toUpperCase())
      assert.equal(inbox.get(email).length,1)
      const rows = await query(`SELECT p.born_on,p.display_name,i.secret_hash,v.code_hash,s.id
        FROM rk.identities i JOIN rk.email_verifications v ON v.identity_id=i.id
        JOIN rk.accounts a ON a.id=i.account_id JOIN rk.profiles p ON p.id=a.profile_id
        JOIN rk.spaces s ON s.personal_owner=p.id JOIN rk.members m ON m.space_id=s.id AND m.profile_id=p.id
        WHERE i.subject=$1 AND m.role='owner' AND s.kind='personal'`,[email])
      assert.equal(rows.length,1)
      assert.equal(rows[0].born_on,null)
      assert.equal(rows[0].display_name,'Dini')
      assert.ok(rows[0].secret_hash.startsWith('scrypt$') && !rows[0].secret_hash.includes(password))
      assert.ok(/^[0-9a-f]{64}$/.test(rows[0].code_hash))
      personal=rows[0].id
      const failure=await login(401)
      assert.equal(failure.data.code,(await login(401,password,address())).data.code)
      await call('me',null,{},401)
    })
    await t.test('OTP salah, kedaluwarsa, jeda kirim, penggantian, verifikasi dan pemakaian ulang',async () => {
      const old=code(pending)
      await verify(pending,401,old==='000000'?'000001':'000000')
      await expire(email,"expires_at=clock_timestamp()-interval '1 minute'")
      await verify(pending,401)
      await call('auth/resend',pending,{},202)
      assert.equal(inbox.get(email).length,1)
      await allowResend(email)
      await call('auth/resend',pending,{},202)
      assert.equal(inbox.get(email).length,2)
      if (code(pending)!==old) await verify(pending,401,old)
      first=await verify(pending)
      await verify(pending,401)
      await signup(email)
      assert.equal(inbox.get(email).length,2)
      assert.match(first.setCookie,/Path=\/; HttpOnly; SameSite=Lax/)
      assert.equal(first.data.expiresIn,900)
      const jwt=JSON.parse(Buffer.from(first.data.accessToken.split('.')[1],'base64url'))
      assert.equal(jwt.exp-jwt.iat,900)
      await login(401,password+'salah')
    })
    await t.test('profil belum selesai, tanggal valid, privasi dan penolakan perubahan sensitif',async () => {
      second=await login()
      const me=(await call('me',null,second.auth)).data
      assert.equal(me.onboardingCompleted,false)
      assert.equal(me.activeSpace,undefined)
      assert.equal(me.bornOn,undefined)
      await call('me/active-space',{spaceId:personal},second.auth,404)
      for(const bad of [{bornOn:'2024-02-30'},{bornOn:'2999-01-01'},{zone:'Mars/Phobos'},{profileId:me.id}])
        await call('me',{...onboarding,...bad},second.auth,400)
      const profile=(await call('me',onboarding,first.auth)).data
      assert.equal(profile.onboardingCompleted,true)
      assert.equal(profile.hideName,true)
      assert.equal(profile.activeSpace.id,personal)
      assert.equal(profile.activeSpace.zone,onboarding.zone)
      await call('me',onboarding,second.auth,409)
    })
    await t.test('isolasi dua pengguna dan dua keluarga, cursor dan pemulihan ruang terakhir',async () => {
      const another=await verify(await signup(address()))
      const other=(await call('me',onboarding,another.auth)).data
      const makeFamily=async pid=>{
        const [{id}]=await query("INSERT INTO rk.spaces(kind,label) VALUES('core','Keluarga uji') RETURNING id")
        await query("INSERT INTO rk.members(space_id,profile_id,role) VALUES($1,$2,'owner')",[id,pid])
        return id
      }
      family=await makeFamily(first.data.profileId)
      const foreign=await makeFamily(other.id)
      for(const id of [other.activeSpace.id,foreign,randomUUID()])
        await call('me/active-space',{spaceId:id},first.auth,404)
      await call('me/active-space',{spaceId:family},another.auth,404)
      const page=(await call('me/spaces?limit=1',null,first.auth)).data
      const next=(await call('me/spaces?cursor='+page.nextCursor,null,first.auth)).data
      assert.deepEqual([page.items[0].id,next.items[0].id].sort(),[personal,family].sort())
      await call('me/spaces?cursor='+page.nextCursor,null,another.auth,404)
      await call('me/active-space',{spaceId:family},first.auth)
      const restored=await login()
      assert.equal((await call('me',null,restored.auth)).data.activeSpace.id,family)
      await query('UPDATE rk.members SET left_at=now() WHERE space_id=$1 AND profile_id=$2',[family,first.data.profileId])
      assert.equal((await call('me',null,restored.auth)).data.activeSpace.id,personal)
      await call('me/active-space',{spaceId:family},restored.auth,404)
    })
    await t.test('cookie, CSRF, double refresh, batas absolut, logout perangkat ini dan pencabutan',async () => {
      const cookie=first.cookie
      await call('auth/refresh',null,{...cookie,origin:'null'},403)
      await call('auth/refresh',null,{cookie:cookie.cookie},403)
      await call('auth/refresh',null,{...cookie,'x-csrf-token':'invalid'},401)
      const attempts=await Promise.all([1,2].map(()=>call('auth/refresh',null,cookie,null)))
      assert.deepEqual(attempts.map(a=>a.status).sort(),[200,401])
      const rotated=attempts.find(a=>a.status===200)
      assert.ok(rotated.cookie.cookie!==cookie.cookie)
      assert.equal(rotated.setCookie.split('Expires=')[1],first.setCookie.split('Expires=')[1])
      await call('auth/refresh',null,cookie,401)
      const out=await call('auth/logout',null,rotated.cookie,204)
      assert.ok(out.setCookie.includes('1970'))
      await call('me',null,rotated.auth,401)
      await call('me',null,first.auth,401)
      await call('auth/refresh',null,rotated.cookie,401)
      await call('me',null,second.auth)
      const jwt=JSON.parse(Buffer.from(second.data.accessToken.split('.')[1],'base64url'))
      const [{seconds}]=await query('SELECT extract(epoch from expires_at-created_at)::int AS seconds FROM rk.sessions WHERE id=$1',[jwt.sid])
      assert.equal(seconds,2592000)
      await query("UPDATE rk.sessions SET expires_at=now()-interval '1 minute' WHERE id=$1",[jwt.sid])
      await call('me',null,second.auth,401)
      await call('auth/refresh',null,second.cookie,401)
      const last=await login()
      await query('UPDATE rk.accounts SET disabled_at=now() WHERE profile_id=$1',[first.data.profileId])
      await call('me',null,last.auth,401)
      await login(401)
    })
    await t.test('lima percobaan per kode dan lima pengiriman per jam',async () => {
      const another=await signup(address())
      for(let n=0;n<5;n++) await verify(another,401,code(another)==='000000'?'000001':'000000')
      await verify(another,401)
      for(let n=0;n<5;n++){
        await allowResend(another.email)
        await call('auth/resend',another,{},202)
      }
      assert.equal(inbox.get(another.email).length,5)
      await verify(another)
    })
    await t.test('batas laju 429 menyertakan Retry-After dan tidak memantulkan masukan',async () => {
      const target=address()
      for(let n=0;n<15;n++) await login(401,'sandi yang salah sekali ya',target)
      const limited=await login(429,'sandi yang salah sekali ya',target)
      assert.deepEqual(Object.keys(limited.data).sort(),['code','message','requestId'])
      assert.equal(limited.data.code,'RATE_LIMITED')
      assert.match(limited.retryAfter,/^[1-9][0-9]{0,3}$/)
      assert.ok(Number(limited.retryAfter)<=60,'jendela batas laju satu menit')
      assert.ok(!JSON.stringify(limited.data).includes(target))
      // Unaffected addresses still work: the limit is per address and action.
      await login(401,'sandi yang salah sekali ya',address())
    })
  } finally {
    if (runner.isTransactionActive) await runner.rollbackTransaction()
    await runner.release()
    await app.close()
    await owner.destroy()
  }
})
