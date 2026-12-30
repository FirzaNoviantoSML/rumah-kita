import 'reflect-metadata'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {test} from 'node:test'
import {NestFactory} from '@nestjs/core'
import {DataSource} from 'typeorm'
import {AppModule} from '../dist/app.module.js'
import {dbOptions} from '../dist/database.js'
import {configureHttp} from '../dist/http.js'
import {Sessions} from '../dist/auth/sessions.js'
import {VerificationMail} from '../dist/auth/mail.js'

test('Agenda Sprint 07 melalui HTTP dan PostgreSQL',async t=>{
  assert.match(dbOptions('owner').database,/_integration_dev$/,'gunakan database integrasi fiktif')
  const owner=await new DataSource(dbOptions('owner')).initialize()
  const app=await NestFactory.create(AppModule,{logger:false,abortOnError:false})
  try {
    const codes=new Map()
    app.get(VerificationMail).deliver=async(email,code)=>codes.set(email,code)
    const db=app.get(DataSource)
    const query=db.query.bind(db)
    db.query=async(...args)=>{
      try{return await query(...args)}
      catch(error){if(error.code!=='42501')console.error('SQL Agenda',error.code,error.position);throw error}
    }
    configureHttp(app)
    await app.listen(0,'127.0.0.1')
    const base=(await app.getUrl())+'/api/v1/'
    const origin=app.get(Sessions).origin
    async function call(user,method,path,body,status=200,extra={}){
      const response=await fetch(base+path,{method,headers:{origin,...(user?{authorization:'Bearer '+user.accessToken}:{}),
        ...(body?{'content-type':'application/json'}:{}),...extra},body:body?JSON.stringify(body):undefined})
      const text=await response.text()
      assert.equal(response.status,status,method+' '+path)
      assert.equal(response.headers.get('cache-control'),'no-store')
      return text?JSON.parse(text):undefined
    }
    const password='kata sandi untuk fixture agenda'
    async function user(name,zone='Asia/Jakarta'){
      const email='rk07-'+randomUUID()+'@example.test'
      const pending=await call(null,'POST','auth/register',{email,password,confirmPassword:password,displayName:name},202)
      const session=await call(null,'POST','auth/verify',{email,...pending,code:codes.get(email)})
      await call(session,'PUT','me',{displayName:name,bornOn:'1994-05-10',layout:'adult',zone,hideName:false})
      return session
    }
    const writer=await user('Penulis'),guest=await user('Peserta'),outsider=await user('Keluarga lain')
    const personal='spaces/'+(await call(writer,'GET','me')).activeSpace.id
    const family=await call(writer,'POST','spaces',{label:'Keluarga Agenda A',kind:'core',zone:'Asia/Jakarta',emblem:'sun'},201)
    const other=await call(outsider,'POST','spaces',{label:'Keluarga Agenda B',kind:'extended',zone:'Asia/Jakarta',emblem:'sun'},201)
    const a='spaces/'+family.id, b='spaces/'+other.id
    async function join(who,manager,path){
      const invite=await call(manager,'POST',path+'/invites',undefined,201)
      const join=await call(who,'POST','join-requests',{token:invite.token},202)
      await call(manager,'PUT',path+'/join-requests/'+join.id+'/decision',{decision:'approved'})
      return (await call(who,'GET',path)).membership.id
    }
    const guestId=await join(guest,writer,a)
    await join(guest,outsider,b)
    const schedule={title:'Agenda privat fiktif',zone:'Asia/Jakarta',audience:'private',
      participantIds:[],recurrence:'none',startsLocal:'2027-01-08T12:00',endsLocal:'2027-01-08T13:00'}
    const dates='?from=2027-01-01&to=2027-01-31'

    await t.test('CRUD, privasi, peserta, isolasi ruang dan revision race',async()=>{
      const item=await call(writer,'POST',personal+'/events',schedule,201)
      assert.equal(item.startsAt,'2027-01-08T05:00:00+00:00')
      await call(guest,'GET',personal+'/events/'+item.id,undefined,404)
      await call(writer,'POST',a+'/events',schedule,422)
      await call(writer,'POST',a+'/events',{...schedule,audience:'selected',participantIds:[randomUUID()]},422)
      const shared=await call(writer,'POST',a+'/events',{...schedule,audience:'selected',participantIds:[guestId]},201)
      assert.equal((await call(guest,'GET',a+'/events'+dates)).items[0].id,shared.id)
      assert.equal((await call(guest,'GET',b+'/events'+dates)).items.length,0)
      await call(guest,'PUT',a+'/events/'+shared.id,{...schedule,revision:1},403)
      await call(outsider,'GET',a+'/events/'+shared.id,undefined,404)
      await call(guest,'PUT',a+'/events/'+shared.id+'/rsvp',{response:'yes'},204)
      assert.equal((await call(guest,'GET',a+'/events/'+shared.id)).myResponse,'yes')
      const update=title=>fetch(base+a+'/events/'+shared.id,{method:'PUT',
        headers:{origin,'content-type':'application/json',authorization:'Bearer '+writer.accessToken},
        body:JSON.stringify({...schedule,title,audience:'selected',participantIds:[guestId],revision:1})})
      const responses=await Promise.all([update('Sunting pertama'),update('Sunting kedua')])
      assert.deepEqual(responses.map(r=>r.status).sort(),[200,409])
      await Promise.all(responses.map(r=>r.text()))
      await call(writer,'DELETE',a+'/events/'+shared.id,undefined,409,{'X-Agenda-Revision':'1'})
      await call(writer,'DELETE',a+'/events/'+shared.id,undefined,204,{'X-Agenda-Revision':'2'})
      await call(guest,'GET',a+'/events/'+shared.id,undefined,404)
    })

    await t.test('sepanjang hari, DST, pengulangan, pengecualian dan tanggal spesial',async()=>{
      const baseInput={title:'Seri fiktif',zone:'America/New_York',audience:'private',participantIds:[]}
      await call(writer,'POST',personal+'/events',{...baseInput,recurrence:'none',startsLocal:'2027-03-14T02:30'},422)
      const repeat=await call(writer,'POST',personal+'/events',{...baseInput,recurrence:'weekly',
        startsLocal:'2027-03-07T09:00',endsLocal:'2027-03-07T10:00',repeatUntil:'2027-03-21',
        exceptionDates:['2027-03-14']},201)
      const rows=(await call(writer,'GET',personal+'/events?from=2027-03-01&to=2027-03-31')).items.filter(x=>x.id===repeat.id)
      assert.deepEqual(rows.map(x=>[x.occurrenceDay,x.occurrenceStartsAt]),
        [['2027-03-07','2027-03-07T14:00:00+00:00'],['2027-03-21','2027-03-21T13:00:00+00:00']])
      const allDay=await call(writer,'POST',personal+'/events',{...baseInput,recurrence:'none',
        startsOn:'2027-04-02',endsOn:'2027-04-04'},201)
      assert.equal((await call(writer,'GET',personal+'/events?from=2027-04-03&to=2027-04-03')).items[0].id,allDay.id)
      assert.equal((await call(writer,'GET',personal+'/events?from=2027-04-04&to=2027-04-04')).items.length,0)
      const birthday=await call(writer,'POST',personal+'/special-dates',{...baseInput,recurrence:'yearly',specialType:'birthday',
        startsOn:'2028-02-29',endsOn:'2028-03-01'},201)
      assert.equal((await call(writer,'GET',personal+'/special-dates?from=2029-02-01&to=2029-03-31')).items.length,0)
      const next=(await call(writer,'GET',personal+'/special-dates?from=2032-02-01&to=2032-03-31')).items
      assert.deepEqual(next.map(x=>[x.id,x.occurrenceDay]),[[birthday.id,'2032-02-29']])
      await call(writer,'GET',personal+'/events?from=2027-01-01&to=2027-07-01',undefined,422)
      await call(writer,'GET',personal+'/events?from=2027-02-30',undefined,400)
    })

    await t.test('pengingat unik, isi minimal, perubahan dan pembatalan, preferensi dan pencabutan',async()=>{
      const fixture={...schedule,title:'Judul pribadi tidak boleh ada di inbox',audience:'selected',participantIds:[guestId],
        zone:'UTC',startsLocal:new Date(Date.now()-15*60000).toISOString().slice(0,16),endsLocal:undefined,remindMinutes:0}
      const scheduled=await call(writer,'POST',a+'/events',fixture,201)
      await owner.query("UPDATE rk.events SET updated_at=now()-interval '1 hour' WHERE space_id=$1 AND id=$2",[family.id,scheduled.id])
      await Promise.all([db.query('SELECT rk.agenda_tick(NULL,NULL)'),db.query('SELECT rk.agenda_tick(NULL,NULL)')])
      assert.equal((await owner.query('SELECT count(*)::int AS count FROM rk.notifications WHERE space_id=$1 AND source_id=$2',
        [family.id,scheduled.id]))[0].count,2)
      const read=()=>call(guest,'GET',a+'/notifications')
      const [first,second]=await Promise.all([read(),read()])
      assert.equal(first.items.length,1)
      assert.deepEqual(first,second)
      const n=first.items[0]
      assert.deepEqual(Object.keys(n).sort(),['category','dueAt','id','read'])
      const source=a+'/notifications/'+n.id
      assert.equal((await call(guest,'GET',source+'/source')).id,scheduled.id)
      await call(guest,'PUT',source+'/read',undefined,204)
      assert.equal((await call(guest,'GET',a+'/notifications?unread=true')).items.length,0)
      await call(writer,'PUT',a+'/events/'+scheduled.id,{...fixture,startsLocal:'2031-05-01T09:00',revision:1})
      await call(guest,'GET',source+'/source',undefined,404)
      assert.equal((await read()).items.length,0)
      const revoked=await call(writer,'POST',a+'/events',fixture,201)
      await owner.query("UPDATE rk.events SET updated_at=now()-interval '1 hour' WHERE space_id=$1 AND id=$2",[family.id,revoked.id])
      const next=(await read()).items[0]
      await call(guest,'PUT','me/notification-preferences',{category:'event',enabled:false},204)
      assert.equal((await call(guest,'GET','me/notification-preferences')).items.find(x=>x.category==='event').enabled,false)
      assert.equal((await read()).items.length,0)
      await call(guest,'GET',a+'/notifications/'+next.id+'/source',undefined,404)
      await call(guest,'PUT','me/notification-preferences',{category:'event',enabled:true},204)
      assert.equal((await read()).items.length,0)
      const d=await call(guest,'PUT',a+'/drafts/agenda',{content:'Draf asal A'})
      assert.equal((await call(guest,'GET',b+'/drafts/agenda')).content,undefined)
      assert.equal((await call(guest,'GET',a+'/drafts/agenda')).revision,d.revision)
      await call(writer,'DELETE',a+'/members/'+guestId,undefined,204)
      await call(guest,'GET',a+'/events/'+revoked.id,undefined,404)
      await call(guest,'GET',a+'/drafts/agenda',undefined,404)
      assert.notEqual(await join(guest,writer,a),guestId)
      await call(guest,'GET',a+'/events/'+revoked.id,undefined,404)
      assert.equal((await call(guest,'GET',a+'/drafts/agenda')).content,undefined)
    })

    await t.test('akun kelolaan hanya bisa membaca daftar agenda keluarga yang memang dibagikan',async()=>{
      const solo=await user('Wali agenda')
      const space=await call(solo,'POST','spaces',{label:'Keluarga terbatas',kind:'core',zone:'Asia/Jakarta',emblem:'sun'},201)
      const c='spaces/'+space.id
      await call(solo,'POST','me/reauth',{password})
      const child=await call(solo,'POST',c+'/children',{displayName:'Anak fiktif',bornOn:'2020-05-01'},201)
      const member=(await call(solo,'GET',c)).membership.id
      await call(solo,'PUT',c+'/children/'+child.id+'/guardians/'+member,
        {step:'declare',confirmed:true,responsibility:true,setsAge:false},204)
      const username='rk07.'+randomUUID().slice(0,8)
      await call(solo,'POST',c+'/children/'+child.id+'/account',{username,pin:'482915'},201)
      const kid=await call(null,'POST','auth/child',{username,pin:'482915'})
      assert.equal((await call(kid,'GET',c+'/agenda/context')).canCreate,false)
      await call(solo,'POST',c+'/events',{...schedule,audience:'family'},201)
      assert.equal((await call(kid,'GET',c+'/events'+dates)).items.length,1)
      await call(kid,'POST',c+'/events',{...schedule,audience:'family'},403)
      await call(kid,'GET',c+'/drafts/agenda',undefined,403)
      await call(kid,'GET',c+'/notifications',undefined,403)
      await call(kid,'GET','me/notification-preferences',undefined,403)
    })

    await t.test('role runtime dilarang membaca tabel langsung dan fungsi helper',async()=>{
      await assert.rejects(db.query('SELECT * FROM rk.events'),{code:'42501'})
      await assert.rejects(db.query("SELECT * FROM rk.agenda_visible(gen_random_uuid(),gen_random_uuid(),false)"),{code:'42501'})
      await assert.rejects(db.query('SELECT * FROM rk.notifications'),{code:'42501'})
    })
  } finally {
    await app.close()
    await owner.destroy()
  }
})
