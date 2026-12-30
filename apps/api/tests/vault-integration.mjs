import 'reflect-metadata'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { NestFactory } from '@nestjs/core'
import { DataSource } from 'typeorm'
import { VaultController } from '../dist/vault.controller.js'
import { AppModule } from '../dist/app.module.js'
import { configureHttp } from '../dist/http.js'
import { dbOptions } from '../dist/database.js'
import { VerificationMail } from '../dist/auth/mail.js'
import { Sessions } from '../dist/auth/sessions.js'
import { OAuthService } from '../dist/auth/oauth.service.js'

const unique = () => randomUUID().slice(0, 8)
const address = () => 'rkclosure-' + unique() + '@example.test'
const password = 'kata sandi untuk uji lokal'
const onboarding = { displayName: 'Dina', bornOn: '1994-10-20', layout: 'adult', zone: 'Asia/Jakarta', hideName: false }
const macUa = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
test('Vault dan fixture diary terenkripsi melalui HTTP dan PostgreSQL', async t => {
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
    // Keep the historical A2 fixture separate from the mounted product routes.
    app.getHttpAdapter().getInstance().post('/api/v1/test/diary',async (req,res)=>{
      res.setHeader('Cache-Control','no-store')
      try {
        req.session=await app.get(Sessions).bearer(req.headers.authorization?.slice(7)??'')
        if(!req.session) return res.sendStatus(401)
        const {proof,id,ciphertext}=req.body
        if(!proof) return res.sendStatus(403)
        await app.get(VaultController).authorize(req,proof,'check',['fixture',id,ciphertext??null])
        if(ciphertext) {
          await query("insert into rk.journals(id,author_id,kind,local_day,body_cipher) values($1,$2,'diary',current_date,decode($3,'hex'))",[id,req.session.profileId,ciphertext])
          return res.sendStatus(204)
        }
        const [row]=await query("select encode(body_cipher,'hex') as ciphertext from rk.journals where id=$1 and author_id=$2",[id,req.session.profileId])
        return row?res.json(row):res.sendStatus(404)
      } catch(error) {if(!error.getStatus) console.error(error.name,error.code);return res.sendStatus(403)}
    })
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

    const client=await import('../../web/app/vault-client.ts')
    const secret=randomUUID(), recovery=client.recoveryKey(), diary='Diary '+randomUUID()
    const [user,other]=await Promise.all([createUser(),createUser()])
    const post=async(u,op,body,expected)=>{
      const r=await call('POST','me/vault'+(op?'/'+op:''),{headers:bearer(u),body,expected})
      for(const value of [secret,recovery,diary])assert.ok(!r.text.includes(value))
      return r
    }
    const challenge=async(purpose,u=user)=>(await post(u,'',{purpose},200)).data
    const check=async(keys,u=user)=>client.sign(await challenge('check',u),keys)
    const enroll=async(u=user)=>client.enroll(await challenge('create',u),secret,recovery)
    await call('POST','me/vault',{body:{purpose:'create'},expected:401})
    await post(user,'',{purpose:'open',accountId:other.profileId},400)
    await post(user,'create',await enroll(),403)
    await reauth(user)
    const proofs=await Promise.all([enroll(),enroll()])
    const created=await Promise.all(proofs.map(proof=>post(user,'create',proof)))
    assert.deepEqual(created.map(r=>r.status).sort(),[201,409])
    const status=await challenge('open')
    await assert.rejects(client.unlock(status,randomUUID()))
    const {keys,proof}=await client.unlock(status,secret)
    await post(other,'open',proof,403)
    await post(user,'check',proof,403)
    await post(user,'open',{...proof,signature:'0'.repeat(128)},403)
    await post(user,'open',proof,200)
    await post(user,'open',proof,403)
    await post(user,'check',await check(keys),200)
    const id=randomUUID()
    const requestDiary=async(u,k,action,entry=null,revision=null,ciphertext=null,expected=200)=>{
      const method={list:'GET',read:'GET',create:'POST',update:'PUT',delete:'DELETE'}[action]
      const path='me/diaries'+(entry&&action!=='create'?'/'+entry:'')
      const proof=await client.sign(await challenge('check',u),k,{},['diary',action,entry,revision,ciphertext])
      const headers={...bearer(u),'x-vault-proof':JSON.stringify(proof)}
      if(action==='delete')headers['x-diary-revision']=String(revision)
      const body=action==='create'?{id:entry,ciphertext}:action==='update'?{revision,ciphertext}:undefined
      return (await call(method,path,{headers,body,expected})).data
    }
    const privateId=randomUUID()
    const original=await client.encryptEntry(keys,privateId,1,diary)
    await requestDiary(user,keys,'create',privateId,null,original,201)
    await call('GET','me/diaries',{headers:bearer(user),expected:403})
    const list=await requestDiary(user,keys,'list')
    assert.equal(list.items.length,1)
    const first=await requestDiary(user,keys,'read',privateId)
    assert.equal(await client.decryptEntry(keys,privateId,1,first.ciphertext),diary)
    const updated=await client.encryptEntry(keys,privateId,2,diary+' baru')
    await requestDiary(user,keys,'update',privateId,1,updated)
    await requestDiary(user,keys,'update',privateId,1,updated,409)
    await requestDiary(user,keys,'delete',privateId,1,null,409)
    const ciphertext=await client.encryptEntry(keys,id,1,diary)
    assert.ok(!ciphertext.includes(Buffer.from(diary).toString('hex')))
    const fixture=async(u,body,expected)=>{
      const response=await fetch(base+'test/diary',{method:'POST',headers:{...bearer(u),'content-type':'application/json'},body:JSON.stringify(body)})
      assert.equal(response.status,expected)
      assert.equal(response.headers.get('cache-control'),'no-store')
      return response
    }
    const entry=async(u,k,content)=>{
      const proof=await client.sign(await challenge('check',u),k,{},['fixture',id,content??null])
      return {id,ciphertext:content,proof}
    }
    await fixture(user,await entry(user,keys,ciphertext),204)
    const stored=(await (await fixture(user,await entry(user,keys),200)).json()).ciphertext
    assert.equal(await client.decryptEntry(keys,id,1,stored),diary)
    await fixture(user,{id},403)
    await fixture(user,{...await entry(user,keys),id:randomUUID()},403)
    await assert.rejects(client.decryptEntry(keys,randomUUID(),1,stored))
    await assert.rejects(client.decryptEntry(keys,id,2,stored))
    await assert.rejects(client.decryptEntry({...keys,profileId:other.profileId},id,1,stored))
    await assert.rejects(client.decryptEntry({...keys,keyVersion:2},id,1,stored))
    await assert.rejects(client.decryptEntry(keys,id,1,stored.slice(0,-2)+(stored.endsWith('ff')?'00':'ff')))
    await reauth(other)
    await post(other,'create',await enroll(other),201)
    const second=await client.unlock(await challenge('open',other),secret)
    await post(other,'open',second.proof,200)
    await fixture(other,await entry(other,second.keys),404)
    await requestDiary(other,second.keys,'read',privateId,null,null,404)
    await assert.rejects(client.decryptEntry(second.keys,id,1,stored))
    await post(user,'create',proofs[0],403)
    const replacement=await challenge('create')
    await post(user,'create',{...proofs[0],challenge:replacement.challenge,wrapVersion:1},409)
    const next=randomUUID()
    const rotation=await client.unlock(await challenge('rotate'),secret,'pass',next,recovery)
    await post(user,'open',{...rotation.proof,publicKey:status.publicKey},400)
    await post(user,'open',{...rotation.proof,pass:'0'.repeat(184)},403)
    await post(user,'open',rotation.proof,200)
    await post(user,'check',await check(keys),403)
    await assert.rejects(client.unlock(await challenge('open'),secret))
    const restored=await client.unlock(await challenge('rotate'),recovery,'recovery',secret)
    await post(user,'open',restored.proof,200)
    const current=await challenge('open')
    assert.equal(current.wrapVersion,3)
    const unlocked=await client.unlock(current,secret)
    await post(user,'open',unlocked.proof,200)
    assert.equal(await client.decryptEntry(unlocked.keys,id,1,stored),diary)
    const expired=await check(keys)
    await query("update rk.vault_challenges set expires_at=now()-interval '1 second' where nonce=$1",[expired.challenge])
    await post(user,'check',expired,403)
    await query("update rk.vault_access set expires_at=now()-interval '1 second' where session_id=$1",[current.sessionId])
    await post(user,'check',await check(keys),403)
    await post(user,'open',(await client.unlock(await challenge('open'),secret)).proof,200)
    await call('DELETE','me/vault',{headers:bearer(user),expected:204})
    await post(user,'check',await check(keys),403)
    const refreshed=await call('POST','auth/refresh',{headers:{cookie:user.refresh,'x-csrf-token':user.csrfToken},expected:200})
    await post(refreshed.data,'open',{...(await client.unlock(await challenge('open'),secret)).proof,signature:'0'.repeat(128)},403)
    await post(user,'open',(await client.unlock(await challenge('open'),secret)).proof,200)
    await call('POST','auth/logout',{headers:{cookie:other.refresh,'x-csrf-token':other.csrfToken},expected:204})
    await post(other,'',{purpose:'open'},401)
    await call('POST','auth/recovery',{body:{email:user.email},expected:202})
    const token=resets.get(user.email)[0].split('=')[1],newPassword=randomUUID()
    await call('POST','auth/reset',{body:{token,password:newPassword,confirmPassword:newPassword},expected:204})
    await post(user,'',{purpose:'open'},401)
    assert.equal(await count('select count(*) from rk.vault_access where session_id=$1',[current.sessionId]),0)
    const login=await call('POST','auth/login',{body:{email:user.email,password:newPassword},expected:200})
    await fixture(login.data,{id},403)
    await assert.rejects(client.unlock(await challenge('open',login.data),newPassword))
    const reopened=await client.unlock(await challenge('open',login.data),secret)
    await post(login.data,'open',reopened.proof,200)
    assert.equal(await client.decryptEntry(reopened.keys,id,1,stored),diary)
    const freshEntry=await requestDiary(login.data,reopened.keys,'read',privateId)
    assert.equal(await client.decryptEntry(reopened.keys,privateId,2,freshEntry.ciphertext),diary+' baru')
    await requestDiary(login.data,reopened.keys,'delete',privateId,2,null,204)
    await requestDiary(login.data,reopened.keys,'read',privateId,null,null,404)

    await t.test('draf, mood, sharing dan refleksi hanya memakai amplop Vault dan izin aktif',async()=>{
      const writer=await createUser(), reader=await createUser(), colleague=await createUser(), newcomer=await createUser()
      async function openFor(who){
        await reauth(who)
        await post(who,'create',await enroll(who),201)
        const state=await client.unlock(await challenge('open',who),secret)
        await post(who,'open',state.proof,200)
        return {...who,keys:state.keys}
      }
      const w=await openFor(writer),r=await openFor(reader),c=await openFor(colleague),n=await openFor(newcomer)
      const apiCall=async(who,method,path,body,expected=200)=>call(method,path,{body,expected,headers:bearer(who)})
      const signed=async(who,method,path,binding,body,expected=200,extra={})=>{
        const proof=await client.sign(await challenge('check',who),who.keys,{},binding)
        return (await call(method,path,{body,expected,headers:{...bearer(who),'x-vault-proof':JSON.stringify(proof),...extra}})).data
      }
      const personal=(await apiCall(w,'GET','me')).data.activeSpace.id
      const family=(await apiCall(w,'POST','spaces',{label:'Keluarga Vault',kind:'core',zone:'Asia/Jakarta',emblem:'sun'},201)).data.id
      const room='spaces/'+family
      async function join(who){
        const {data:invite}=await apiCall(w,'POST',room+'/invites',undefined,201)
        const {data:pending}=await apiCall(who,'POST','join-requests',{token:invite.token},202)
        await apiCall(w,'PUT',room+'/join-requests/'+pending.id+'/decision',{decision:'approved'})
        return (await apiCall(who,'GET',room)).data.membership.id
      }
      const readerId=await join(r), colleagueId=await join(c)

      const draftPath='me/diary-drafts/'+personal
      const draftVersion=randomUUID()
      const draftCipher=await client.sealPrivate(w.keys,'rk-diary-draft-v1',[personal,draftVersion],diary)
      const putDraft=(previous,version,ciphertext,expected=200)=>signed(w,'PUT',draftPath,
        ['diary-draft','put',personal,previous,version,ciphertext],{previous,version,ciphertext},expected)
      assert.equal((await signed(w,'GET',draftPath,['diary-draft','get',personal,null,null,null])).draft,null)
      await apiCall(w,'GET',draftPath,undefined,403)
      await putDraft(null,draftVersion,draftCipher)
      await putDraft(null,randomUUID(),draftCipher,409)
      await signed(r,'GET',draftPath,['diary-draft','get',personal,null,null,null],undefined,404)
      await signed(w,'GET','me/diary-drafts/'+family,['diary-draft','get',family,null,null,null],undefined,404)
      const saved=(await signed(w,'GET',draftPath,['diary-draft','get',personal,null,null,null])).draft
      assert.equal(await client.openPrivate(w.keys,'rk-diary-draft-v1',[personal,saved.version],saved.ciphertext),diary)
      await assert.rejects(client.openPrivate(w.keys,'rk-diary-draft-v1',[family,saved.version],saved.ciphertext))
      await assert.rejects(client.openPrivate(w.keys,'rk-diary-draft-v1',[personal,randomUUID()],saved.ciphertext))
      if(live){
        // Change only this run's fixture to test the server clock boundary.
        await query("update rk.diary_drafts set expires_at=clock_timestamp()-interval '1 minute' where space_id=$1 and version=$2",
          [personal,draftVersion])
        assert.equal((await signed(w,'GET',draftPath,['diary-draft','get',personal,null,null,null])).draft,null)
      }else{
        await signed(w,'DELETE',draftPath,['diary-draft','delete',personal,draftVersion,null,null],undefined,204,
          {'x-diary-draft-version':draftVersion})
      }

      const moodId=await client.moodDayId(w.keys,'2026-12-23')
      assert.notEqual(moodId,await client.moodDayId(r.keys,'2026-12-23'))
      const moodPath='me/moods/'+moodId
      const moodCipher=await client.sealPrivate(w.keys,'rk-private-mood-v1',[moodId,1],
        JSON.stringify({day:'2026-12-23',value:3,note:diary}))
      await apiCall(w,'GET','me/moods',undefined,403)
      await signed(w,'POST','me/moods',['mood','create',moodId,null,moodCipher],{id:moodId,ciphertext:moodCipher},201)
      await signed(w,'POST','me/moods',['mood','create',moodId,null,moodCipher],{id:moodId,ciphertext:moodCipher},409)
      await signed(n,'GET',moodPath,['mood','read',moodId,null,null],undefined,404)
      const mood=(await signed(w,'GET','me/moods',['mood','list',null,null,null])).items[0]
      assert.equal(JSON.parse(await client.openPrivate(w.keys,'rk-private-mood-v1',[moodId,1],mood.ciphertext)).note,diary)
      assert.equal((await query('select count(*)::int n from rk.private_moods where profile_id=$1',[w.profileId]))[0].n,1)
      await signed(w,'DELETE',moodPath,['mood','delete',moodId,1,null],undefined,204,{'x-mood-revision':'1'})
      await signed(w,'PUT',moodPath,['mood','update',moodId,1,moodCipher],{revision:1,ciphertext:moodCipher},409)
      assert.equal((await signed(w,'GET',moodPath,['mood','read',moodId,null,null])).ciphertext,null)

      const id=randomUUID(), cipher=await client.encryptEntry(w.keys,id,1,diary)
      await requestDiary(w,w.keys,'create',id,null,cipher,201)
      const sharing=(who,action,method,path,space=null,entry=null,binding=null,body,expected=200)=>
        signed(who,method,path,['sharing',action,space,entry,binding],body,expected)
      const keyPath='me/diary-recipient-key'
      async function receive(who,previous=null){
        const key=await client.createRecipient(who.keys)
        return (await sharing(who,'put-key','PUT',keyPath,null,null,
          [key.version,previous,key.publicKey,key.wrappedKey],{...key,previous})).key
      }
      const audiencePath='me/diaries/'+id+'/audience', sharedPath=room+'/shared/diaries'
      const rKey=await receive(r), cKey=await receive(c)
      assert.equal((await sharing(w,'get-audience','GET',audiencePath,null,id)).mode,'private')
      async function publish(mode,accessRevision,recipients,expected=200){
        const patch=mode==='private'?{ciphertext:null,recipients:[]}:
          await client.sealShare(family,{authorId:w.profileId,id,revision:1,accessRevision:accessRevision+1},
            JSON.stringify({text:diary,day:'2026-12-23'}),recipients)
        const spaceId=mode==='private'?null:family
        const boxes=patch.recipients.map(b=>[b.memberId,b.keyVersion,b.publicKey,b.ephemeralKey,b.wrappedKey])
        return sharing(w,'put-audience','PUT',audiencePath,spaceId,id,[mode,1,accessRevision,patch.ciphertext,boxes],
          {mode,revision:1,accessRevision,spaceId,...patch},expected)
      }
      const readerBox={memberId:readerId,keyVersion:rKey.version,publicKey:rKey.publicKey}
      const colleagueBox={memberId:colleagueId,keyVersion:cKey.version,publicKey:cKey.publicKey}
      const recipients=Array.from({length:100},()=>({...readerBox,memberId:randomUUID(),
        ephemeralKey:rKey.publicKey,wrappedKey:rKey.wrappedKey}))
      const largeCipher='a'.repeat(65536)
      const largeBinding=recipients.map(box=>[box.memberId,box.keyVersion,box.publicKey,box.ephemeralKey,box.wrappedKey])
      await sharing(w,'put-audience','PUT',audiencePath,family,id,['selected',1,0,largeCipher,largeBinding],
        {mode:'selected',accessRevision:0,revision:1,spaceId:family,ciphertext:largeCipher,recipients},409)
      await sharing(r,'read','GET',sharedPath+'/'+id,family,id,null,undefined,404)
      await apiCall(w,'GET',sharedPath,undefined,403)
      await publish('family',0,[readerBox],409)
      await publish('selected',0,[{...readerBox,publicKey:cKey.publicKey}],409)
      await publish('selected',0,[readerBox])
      await publish('selected',0,[readerBox],409)
      await sharing(c,'read','GET',sharedPath+'/'+id,family,id,null,undefined,404)
      await publish('family',1,[readerBox,colleagueBox])
      const shared=await sharing(r,'read','GET',sharedPath+'/'+id,family,id)
      const rPrivate=await client.openRecipient(r.keys,rKey)
      assert.equal(JSON.parse(await client.openShare(family,shared,rKey,rPrivate)).text,diary)
      await assert.rejects(client.openShare(randomUUID(),shared,rKey,rPrivate))
      await assert.rejects(client.openShare(family,{...shared,accessRevision:3},rKey,rPrivate))
      assert.equal((await sharing(c,'list','GET',sharedPath,family)).items.length,1)
      const newcomerId=await join(n)
      assert.ok(newcomerId)
      assert.deepEqual((await sharing(n,'list','GET',sharedPath,family)).items,[])
      await receive(c,cKey.version)
      await sharing(c,'read','GET',sharedPath+'/'+id,family,id,null,undefined,404)
      await apiCall(r,'POST',room+'/leave',undefined,204)
      await sharing(r,'list','GET',sharedPath,family,null,null,undefined,403)
      await post(r,'open',(await client.unlock(await challenge('open',r),secret)).proof,200)
      await sharing(r,'list','GET',sharedPath,family,null,null,undefined,404)
      assert.notEqual(await join(r),readerId)
      await post(r,'open',(await client.unlock(await challenge('open',r),secret)).proof,200)
      assert.deepEqual((await sharing(r,'list','GET',sharedPath,family)).items,[])
      await publish('private',2,[])
      assert.equal((await requestDiary(w,w.keys,'read',id)).revision,1)

      const reflectionPath='me/diaries/'+id+'/reflection'
      const reflect=(who,action,method,path,entry=null,binding=null,body,expected=200)=>
        signed(who,method,path,['reflection',action,entry,binding],body,expected)
      const consentPath='me/consents/reflection'
      await reflect(w,'read','GET',reflectionPath,id,null,undefined,403)
      await reflect(w,'grant','PUT',consentPath,null,['usang'],{policyVersion:'usang'},400)
      const {consentId}=await reflect(w,'grant','PUT',consentPath,null,['mock-local-v1'],{policyVersion:'mock-local-v1'})
      const claim=()=>reflect(w,'claim','POST',reflectionPath+'/retry',id,[1,consentId],{revision:1,consentId})
      const {attempt}=await claim()
      await reflect(w,'claim','POST',reflectionPath+'/retry',id,[1,consentId],{revision:1,consentId},409)
      await reflect(w,'complete','PUT',reflectionPath,id,[1,consentId,attempt,null],{revision:1,consentId,attempt,ciphertext:null},204)
      assert.equal((await reflect(w,'read','GET',reflectionPath,id)).status,'failed')
      const next=await claim()
      const reflection=await client.sealPrivate(w.keys,'rk-reflection-mock-v1',[id,1,consentId,next.attempt],diary)
      await reflect(w,'complete','PUT',reflectionPath,id,[1,consentId,next.attempt,reflection],
        {revision:1,consentId,attempt:next.attempt,ciphertext:reflection},204)
      assert.equal((await reflect(w,'read','GET',reflectionPath,id)).ciphertext,reflection)
      await reflect(r,'read','GET',reflectionPath,id,null,undefined,404)
      await reflect(w,'revoke','DELETE',consentPath,null,null,undefined,204)
      await reflect(w,'read','GET',reflectionPath,id,null,undefined,403)
      const {consentId:renewed}=await reflect(w,'grant','PUT',consentPath,null,['mock-local-v1'],{policyVersion:'mock-local-v1'})
      assert.notEqual(renewed,consentId)
      const late=await reflect(w,'claim','POST',reflectionPath+'/retry',id,[1,renewed],{revision:1,consentId:renewed})
      await requestDiary(w,w.keys,'delete',id,1,null,204)
      await reflect(w,'complete','PUT',reflectionPath,id,[1,renewed,late.attempt,reflection],
        {revision:1,consentId:renewed,attempt:late.attempt,ciphertext:reflection},404)
      assert.deepEqual((await query('select status,result_cipher from rk.reflections where journal_id=$1',[id])),
        [{status:'discarded',result_cipher:null}])
    })
    if(live) await runner.startTransaction()
    await query("select set_config('rk.profile_id',$1,true)",[user.profileId])
    const [old]=await query('select content,mood_value from rk.read_journal($1)',[id])
    assert.deepEqual(old,{content:null,mood_value:null})
  }finally{
    if(runner.isTransactionActive) await runner.rollbackTransaction()
    await runner.release()
    await app.close()
    await owner.destroy()
  }
})
