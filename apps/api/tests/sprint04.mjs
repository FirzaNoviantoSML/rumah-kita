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
import { OAuthService } from '../dist/auth/oauth.service.js'

const unique = () => randomUUID().slice(0, 8)
const address = () => 'rk04-' + unique() + '@example.test'
const password = 'kata sandi untuk uji lokal'
const onboarding = { displayName: 'Dina', bornOn: '1994-10-20', layout: 'adult', zone: 'Asia/Jakarta', hideName: false }
const macUa = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
test('Sprint 04 • keluarga, undangan, keanggotaan dan draf', async t => {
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
    const ownerUser=await createUser(), admin=await createUser(), second=await createUser(), member=await createUser(), guest=await createUser()
    const {zone}=onboarding
    const make=(user,label,kind='core')=>post(user,'spaces',{label,zone,kind,emblem:'sun'},201)
    const original=await get(ownerUser,'me')
    const personal='spaces/'+original.activeSpace.id
    const a=await make(ownerUser,'  A  '), b=await make(ownerUser,'B','extended')
    const c=await make(second,'C'), d=await make(second,'D','extended')
    const A='spaces/'+a.id,B='spaces/'+b.id,C='spaces/'+c.id
    const issue=(user,space=A)=>post(user,space+'/invites',undefined,201)
    const apply=(user,inv,status=202)=>post(user,'join-requests',{token:inv.token},status)
    const decide=(user,j,decision='approved',status=200)=>put(user,'spaces/'+j.spaceId+'/join-requests/'+j.id+'/decision',{decision},status)
    const role=(user,id,value='admin',status)=>put(user,A+'/members/'+id+'/role',{role:value},status)
    const mid=async(user,space=A)=>(await get(user,space)).membership.id
    const transfer=(user,id,status)=>post(user,A+'/ownership',{successorId:id},status)
    const answer=(user,tr,decision,status)=>put(user,A+'/ownership/'+tr.id,{decision},status)
    const mine=async(user,id)=>(await get(user,'me/join-requests')).items.find(r=>r.id===id).status
    const expireInvite=inv=>query("update rk.invites set created_at=now()-interval '25 hours',expires_at=now()-interval '1 hour' where space_id=$1 and id=$2",[a.id,inv.id])
    const draft=A+'/drafts/settings'
    let adminId,secondId,memberId,inv
    await t.test('dua inti, dua besar, pribadi, validasi dan rollback di tengah pembuatan',async()=>{
      assert.equal(a.label,'A')
      assert.equal(a.membership.role,'owner')
      assert.equal(d.kind,'extended')
      assert.equal((await get(ownerUser,'me/spaces')).items.length,3)
      assert.equal((await get(guest,'me/spaces')).items.length,1)
      await post(ownerUser,'spaces',{zone,label:' ',kind:'core'},400)
      await post(ownerUser,'spaces',{zone:'X/unknown',label:'x',kind:'core'},422)
      await post(ownerUser,personal+'/invites',undefined,404)
      await get(ownerUser,C,404)
      await get(guest,A+'/members',404)
      await get(guest,A,404)
      await get(ownerUser,A,200)
      const tx=live?owner.createQueryRunner():runner
      await tx.startTransaction()
      try {
        const label='rk04-rollback-'+unique()
        if(live) {
          await tx.query("create function pg_temp.fail_member() returns trigger language plpgsql as $$ begin raise exception 'test failure'; end $$")
          await tx.query("create trigger rk04_fail before insert on rk.members for each row execute function pg_temp.fail_member()")
          const [session]=await tx.query('select s.id from rk.sessions s join rk.accounts ac on ac.id=s.account_id where ac.profile_id=$1',[ownerUser.profileId])
          await assert.rejects(tx.query("select rk.family_action($1,'create',null,null,$2)",[session.id,{zone,label,kind:'core'}]),{code:'P0001'})
        } else {
          await tx.query("insert into rk.spaces(kind,label) values ('core',$1)",[label])
          await assert.rejects(tx.query('set constraints all immediate'),{code:'23514'})
        }
        await tx.rollbackTransaction()
        assert.equal(await count('select count(*) from rk.spaces where label=$1',[label]),0)
      } finally { if(live){if(tx.isTransactionActive) await tx.rollbackTransaction(); await tx.release()} }
    })
    await t.test('QR 24 jam terbatas, duplikasi, penolakan dan pengajuan ulang',async()=>{
      inv=await issue(ownerUser)
      assert.ok(Math.abs(Date.parse(inv.expiresAt)-Date.now()-86400000)<10000)
      assert.deepEqual(await post(guest,'invites/preview',{token:inv.token}),{label:'A',kind:'core'})
      const j=await apply(admin,inv)
      assert.equal((await apply(admin,inv)).id,j.id)
      await decide(admin,j,'approved',404)
      await decide(ownerUser,j,'rejected')
      assert.equal(await mine(admin,j.id),'rejected')
      assert.equal((await get(admin,'me/join-requests')).items[0].label,undefined)
      await get(admin,A,404)
      const retry=await apply(admin,inv)
      assert.notEqual(retry.id,j.id)
      await decide(ownerUser,retry)
      await decide(ownerUser,retry,'approved',409)
      await apply(admin,inv,409)
      await decide(ownerUser,await apply(second,inv))
      adminId=await mid(admin); secondId=await mid(second)
      await role(ownerUser,adminId); await role(ownerUser,secondId)
    })
    await t.test('dua Admin, satu persetujuan dan satu membership',async()=>{
      const j=await apply(member,inv)
      assert.deepEqual(await race([admin,second],'PUT',A+'/join-requests/'+j.id+'/decision',{decision:'approved'}),[200,409])
      memberId=await mid(member)
      assert.equal(await mine(member,j.id),'approved')
      assert.equal((await get(admin,A+'/members')).items.length,4)
    })
    await t.test('D-16, batas Admin, audit dan paginasi terikat ruang',async()=>{
      for(const m of (await get(member,A+'/members')).items) assert.deepEqual(Object.keys(m).sort(),['displayName','id'])
      assert.deepEqual(Object.keys(await get(member,A+'/members/'+adminId)).sort(),['displayName','id'])
      const list=await get(admin,A+'/members?limit=1')
      assert.equal(list.items.length,1)
      assert.equal((await get(admin,A+'/members?cursor='+list.nextCursor)).items.length,3)
      await get(ownerUser,B+'/members?cursor='+list.nextCursor,400)
      await get(ownerUser,B+'/members/'+memberId,404)
      await get(member,A+'/audit',403)
      await get(member,A+'/join-requests',403)
      assert.ok((await get(admin,A+'/audit')).items.length>0)
      await put(member,A,{zone,label:'x'},403)
      await put(admin,A,{zone,label:'Anggrek'})
      await role(ownerUser,secondId,'member')
      await get(second,A+'/audit',403)
      await role(ownerUser,secondId,'admin')
      await get(second,A+'/audit')
      await role(admin,memberId,'admin',403)
      await role(admin,secondId,'member',403)
      await role(admin,adminId,'admin',403)
      await del(admin,A+'/members/'+a.membership.id,403)
      await del(admin,A+'/members/'+secondId,403)
      await del(admin,A,403)
      await transfer(admin,memberId,403)
      await post(member,A+'/invites',undefined,403)
      await post(ownerUser,A+'/leave',undefined,409)
      await get(admin,B,404)
      await decide(ownerUser,await apply(admin,await issue(ownerUser,B)))
      assert.equal((await get(admin,B)).membership.role,'member')
      await post(admin,B+'/invites',undefined,403)
    })
    await t.test('regenerasi, pencabutan dan kedaluwarsa membatalkan pending',async()=>{
      const first=await apply(guest,inv)
      const next=await issue(admin)
      await apply(guest,inv,404)
      assert.equal(await mine(guest,first.id),'cancelled')
      const j=await apply(guest,next)
      assert.equal((await apply(guest,next)).id,j.id)
      await del(second,A+'/invites/'+next.id)
      assert.equal(await mine(guest,j.id),'cancelled')
      await decide(admin,j,'approved',409)
      await post(guest,'invites/preview',{token:next.token},404)
      inv=await issue(ownerUser)
      const exp=await apply(guest,inv)
      await expireInvite(inv)
      assert.equal(await mine(guest,exp.id),'expired')
      await decide(admin,exp,'approved',409)
      await get(guest,A,404)
      inv=await issue(ownerUser)
    })
    await t.test('draf terisolasi, konflik, kedaluwarsa 30 hari, keluar dan bergabung kembali',async()=>{
      const [journal]=await query("insert into rk.journals(kind,author_id,local_day,body_cipher) values ('diary',$1,current_date,$2) returning id",[member.profileId,Buffer.from(unique())])
      const saved=await put(member,draft,{content:'privat'})
      assert.ok(Math.abs(Date.parse(saved.expiresAt)-Date.now()-2592000000)<10000)
      assert.deepEqual(await get(member,draft),saved)
      for(const user of [admin,ownerUser])assert.deepEqual(await get(user,draft),{})
      await put(member,draft,{content:'gagal'},409)
      await put(member,draft,{content:'ubah',revision:saved.revision})
      await query("update rk.drafts set updated_at=now()-interval '31 days' where space_id=$1 and member_id=$2",[a.id,memberId])
      assert.deepEqual(await get(member,draft),{})
      await put(member,draft,{content:'asal'})
      await put(member,'me/active-space',{spaceId:a.id})
      await del(admin,A+'/members/'+memberId)
      assert.equal((await get(member,'me')).activeSpace.kind,'personal')
      assert.equal((await get(member,'me/join-requests')).items[0].label,undefined)
      await get(member,draft,404)
      await put(member,'me/active-space',{spaceId:a.id},404)
      await decide(admin,await apply(member,inv))
      assert.notEqual(await mid(member),memberId)
      assert.deepEqual(await get(member,draft),{})
      await post(member,A+'/leave',undefined,204)
      await get(member,A,404)
      await runner.startTransaction()
      try {
        for(const viewer of [member,ownerUser,admin]) {
          await query("select set_config('rk.profile_id',$1,true)",[viewer.profileId])
          assert.equal(await count('select count(*) from rk.read_journal($1)',[journal.id]),viewer===member?1:0)
        }
      } finally {await runner.rollbackTransaction()}
      await post(second,A+'/leave',undefined,204)
      await decide(admin,await apply(second,inv))
      assert.equal((await get(second,A)).membership.role,'member')
      secondId=await mid(second)
    })
    await t.test('transfer memerlukan verifikasi, penerima dewasa dan persetujuan eksplisit',async()=>{
      await transfer(ownerUser,adminId,403)
      await del(ownerUser,A,403)
      await del(ownerUser,'me/account',403)
      await reauth(ownerUser)
      await del(ownerUser,'me/account',409)
      await query("update rk.profiles set born_on=current_date-interval '17 years' where id=$1",[second.profileId])
      await transfer(ownerUser,secondId,422)
      let tr=await transfer(ownerUser,adminId)
      await answer(second,tr,'accepted',403)
      await answer(ownerUser,tr,'accepted',403)
      await answer(admin,tr,'rejected')
      tr=await transfer(ownerUser,adminId)
      await answer(ownerUser,tr,'cancelled')
      tr=await transfer(ownerUser,adminId)
      await query("update rk.ownership_transfers set created_at=now()-interval '25 hours',expires_at=now()-interval '1 hour' where space_id=$1 and id=$2",[a.id,tr.id])
      await answer(admin,tr,'accepted',404)
      assert.equal((await get(ownerUser,A)).membership.role,'owner')
    })
    await t.test('transfer bersamaan atomik, Owner lama Member, kewajiban keluarga kedua tetap',async()=>{
      assert.deepEqual(await race([ownerUser,ownerUser],'POST',A+'/ownership',{successorId:adminId}),[200,409])
      const tr=(await get(admin,A)).transfer
      assert.deepEqual(await race([admin,admin],'PUT',A+'/ownership/'+tr.id,{decision:'accepted'}),[200,404])
      assert.equal((await get(ownerUser,A)).membership.role,'member')
      assert.equal((await get(admin,A)).membership.role,'owner')
      await del(ownerUser,'me/account',409)
      const successor=await mid(admin,B)
      const other=await post(ownerUser,B+'/ownership',{successorId:successor})
      await put(admin,B+'/ownership/'+other.id,{decision:'accepted'})
      assert.equal((await get(ownerUser,'me')).activeSpace.id,original.activeSpace.id)
      await del(ownerUser,'me/account',202)
      await get(ownerUser,'me',401)
      await get(admin,A+'/members/'+a.membership.id,404)
    })
    await t.test('arsip lunak dan pemulihan Owner, tanpa QR lama atau aktivitas baru',async()=>{
      const j=await apply(guest,inv)
      await reauth(admin)
      await query("update rk.profiles set born_on=current_date-interval '19 years' where id=$1",[second.profileId])
      const pending=await transfer(admin,secondId)
      await del(admin,A)
      assert.equal(await mine(guest,j.id),'cancelled')
      await apply(guest,inv,404)
      await get(second,A,404)
      await post(admin,A+'/invites',undefined,404)
      await put(admin,draft,{content:'x'},404)
      assert.equal((await get(admin,'me/archived-spaces')).items[0].id,a.id)
      assert.equal((await get(second,'me/archived-spaces')).items.length,0)
      await del(admin,B)
      assert.equal((await get(admin,'me/spaces')).items.length,1)
      await del(admin,'me/account',409)
      await post(admin,B+'/restore',undefined,204)
      await post(second,A+'/restore',undefined,403)
      await post(admin,A+'/restore',undefined,204)
      assert.equal((await get(admin,A)).invitation,undefined)
      assert.equal((await get(admin,A)).transfer,undefined)
      await answer(second,pending,'accepted',404)
      await apply(guest,inv,404)
      await get(second,A)
      const fresh=await issue(admin)
      const results=[]
      for(let n=0;n<11;n++)results.push((await call('POST','join-requests',{headers:bearer(guest),body:{token:fresh.token}})).status)
      assert.ok(results.includes(429))
    })
  } finally {
    if (runner.isTransactionActive) await runner.rollbackTransaction()
    await runner.release()
    await app.close()
    await owner.destroy()
  }
})
