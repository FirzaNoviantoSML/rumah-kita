'use client'

import {useEffect,useMemo,useState} from 'react'
import {Button,ErrorState,Loading,Modal,Notice,Panel} from '@rk/ui'
import {useDraft} from '../draft'
import {Protected} from '../protected'
import {AppShell} from '../shell'
import {ApiError,errorText,protectedRequest,type Profile,type Schema} from '../session'
import {addDays,blank,category,dateInZone,dateLabel,displayDay,edit,lastDisplayDay,monthKey,monthLabel,
  payload,restored,route,scheduleLabel,stamp,type Context,type Entry,type Form,type Kind} from './calendar-data'
import {Editor} from './editor'
import {Inbox} from './inbox'

function Room({profile,space,initialInbox}:{profile:Profile;space:NonNullable<Profile['activeSpace']>;initialInbox:boolean}){
  const today=dateInZone(new Date(),profile.zone)
  const [month,setMonth]=useState(today.slice(0,7))
  const [day,setDay]=useState(today)
  const [mode,setMode]=useState<'calendar'|'list'|'inbox'>(initialInbox?'inbox':'calendar')
  const [context,setContext]=useState<Context>()
  const [rows,setRows]=useState<Entry[]>()
  const [form,setForm]=useState<Form>()
  const [shown,setShown]=useState<{entry:Entry;on:string}>()
  const [confirm,setConfirm]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [formError,setFormError]=useState('')
  const [message,setMessage]=useState('')
  const [attempt,retry]=useState(0)
  const independent=profile.accountKind==='independent'
  const draft=useDraft(space.id,'agenda',independent)
  const path='spaces/'+space.id
  const monthStart=month+'-01', monthEnd=addDays(monthKey(month,1)+'-01',-1)

  useEffect(()=>{
    if(!draft.initial)return
    const value=restored(draft.initial)
    if(value)setForm(value)
  },[draft.initial])

  useEffect(()=>{
    let active=true
    let running=false
    async function read(){
      if(running||document.hidden)return
      running=true
      try{
        const range='?from='+monthStart+'&to='+monthEnd
        const [rights,events,specials]=await Promise.all([
          protectedRequest<Context>(path+'/agenda/context'),
          protectedRequest<Schema['EventPage']>(path+'/events'+range),
          protectedRequest<Schema['SpecialDatePage']>(path+'/special-dates'+range)
        ])
        if(active){
          setContext(rights)
          setRows([...events.items,...specials.items].sort((a,b)=>
            (a.occurrenceStartsAt??a.startsAt).localeCompare(b.occurrenceStartsAt??b.startsAt)))
        }
      }catch(failure){
        if(active){
          setRows(undefined);setContext(undefined);setShown(undefined);setForm(undefined)
          setError(errorText(failure,'Agenda ruang ini belum bisa dibuka.'))
        }
      }finally{running=false}
    }
    void read()
    const timer=setInterval(()=>void read(),15000)
    document.addEventListener('visibilitychange',read)
    return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',read)}
  },[path,monthStart,monthEnd,attempt])

  const shownId=shown?.entry.id
  const shownKind=shown?.entry.kind
  useEffect(()=>{
    if(!shownId||!shownKind)return
    let active=true
    const check=()=>{
      void protectedRequest<Entry>(path+'/'+route(shownKind)+'/'+shownId).then(entry=>{
        if(active&&!confirm)setShown(current=>current&&current.entry.id===shownId?{...current,entry}:current)
      }).catch(()=>{
        if(active){setShown(undefined);setConfirm(false);setError('Agenda ini sudah tidak tersedia.')}
      })
    }
    const timer=setInterval(check,15000)
    return ()=>{active=false;clearInterval(timer)}
  },[shownId,shownKind,path,confirm])

  const days=useMemo(()=>{
    const itemsByDate=new Map<string,Entry[]>()
    for (const item of rows??[]){
      const first=displayDay(item,profile.zone), last=lastDisplayDay(item,profile.zone)
      for(let cursor=first<monthStart?monthStart:first;cursor<=last&&cursor<=monthEnd;cursor=addDays(cursor,1)){
        const dayItems=itemsByDate.get(cursor)??[]
        dayItems.push(item)
        itemsByDate.set(cursor,dayItems)
      }
    }
    return itemsByDate
  },[rows,profile.zone,monthStart,monthEnd])

  async function open(kind:Kind,id:string,on:string){
    const item=await protectedRequest<Entry>(path+'/'+route(kind)+'/'+id)
    setShown({entry:item,on});setConfirm(false)
  }
  function show(item:Entry){
    setError('')
    void open(item.kind,item.id,displayDay(item,profile.zone))
      .catch(failure=>setError(errorText(failure,'Agenda ini sudah tidak tersedia.')))
  }
  function move(offset:number){
    const next=monthKey(month,offset)
    setMonth(next);setDay(next+'-01');setRows(undefined);setError('')
  }
  function start(kind:Kind){
    setFormError('');setMessage('');setMode('calendar')
    setForm(blank(kind,day,space.zone,space.kind==='personal'))
  }
  function change(next:Form){setForm(next);draft.change(JSON.stringify(next))}
  async function discard(){
    setBusy(true);setFormError('')
    try{await draft.clear();setForm(undefined)}
    catch{setFormError('Draf belum bisa dibuang. Muat ulang bila draf sudah berubah.')}
    finally{setBusy(false)}
  }
  async function save(){
    if(!form||busy)return
    setBusy(true);setFormError('');setError('')
    try {
      await protectedRequest<Entry>(path+'/'+route(form.kind)+(form.id?'/'+form.id:''),payload(form),form.id?'PUT':'POST')
      setForm(undefined)
      setMonth(form.day.slice(0,7));setDay(form.day);setMode('calendar')
      setMessage(form.kind==='special'?'Hari spesial tersimpan.':'Agenda tersimpan.')
      try{await draft.clear()}
      catch{setError('Agenda sudah tersimpan. Draf lama belum bisa dibersihkan.')}
      retry(n=>n+1)
    }catch(failure){
      setFormError(failure instanceof ApiError&&failure.status===409
        ?'Agenda berubah sejak draf dibuka. Salin draf jika perlu, lalu buka versi terbaru.'
        :errorText(failure,'Periksa tanggal, zona waktu dan peserta. Agenda belum tersimpan.'))
    }finally{setBusy(false)}
  }
  async function cancel(){
    if(!shown||busy)return
    const item=shown.entry
    setBusy(true);setError('')
    try{
      await protectedRequest(path+'/'+route(item.kind)+'/'+item.id,undefined,'DELETE',{'X-Agenda-Revision':String(item.revision)})
      setShown(undefined);setConfirm(false);setMessage(item.kind==='special'?'Hari spesial dihapus.':'Agenda dibatalkan.')
      retry(n=>n+1)
    }catch(failure){
      setConfirm(false)
      setError(errorText(failure,'Agenda belum bisa dibatalkan. Buka versi terbarunya dan coba lagi.'))
    }finally{setBusy(false)}
  }
  async function rsvp(response:string){
    if(!shown||busy)return
    const current=shown
    setBusy(true);setError('')
    try{
      await protectedRequest(path+'/events/'+current.entry.id+'/rsvp',{response},'PUT')
      await open('event',current.entry.id,current.on)
      setMessage('Tanggapan tersimpan.')
      retry(n=>n+1)
    }catch(failure){setError(errorText(failure,'Tanggapan belum tersimpan.'))}
    finally{setBusy(false)}
  }

  const choices=mode==='list'?rows:days.get(day)
  const offset=(new Date(stamp(monthStart)).getUTCDay()+6)%7
  const renderEntries=()=>choices?.length?<ul className="rk-agenda-list">{choices.map(item=>{
    const next=displayDay(item,profile.zone)
    const left=Math.round((stamp(next)-stamp(today))/86400000)
    return <li className="rk-row" key={item.id+'-'+item.occurrenceDay}>
      <div className="rk-row-main">
        <strong>{item.title}</strong>
        <small>{mode==='list'?dateLabel(next)+' · ':''}{scheduleLabel(item,profile.zone)}</small>
        {item.kind==='special'&&left>=0&&<small>{left===0?'Hari ini':left+' hari lagi'}</small>}
      </div>
      <Button variant="quiet" onClick={()=>show(item)} aria-label={'Buka '+item.title}>Buka</Button>
    </li>
  })}</ul>:<Notice>{mode==='list'?'Belum ada agenda bulan ini.':'Belum ada agenda pada tanggal ini.'}</Notice>

  return <section className="rk-agenda rk-stack">
    <header className="rk-agenda-head">
      <div><h1>Agenda</h1><span>{space.label}</span></div>
      <div className="rk-actions">
        {!form&&context?.canCreate&&draft.initial!==undefined&&!draft.failed&&
          <><Button onClick={()=>start('event')}>Buat agenda</Button>
            <Button variant="soft" onClick={()=>start('special')}>Buat hari spesial</Button></>}
      </div>
    </header>
    {error&&!shown&&<ErrorState retry={()=>{setError('');retry(n=>n+1)}}>{error}</ErrorState>}
    {message&&<p role="status" className="rk-notice">{message}</p>}
    {independent&&draft.failed&&<ErrorState retry={()=>location.reload()}>Draf ruang ini belum bisa dimuat.</ErrorState>}
    {form?<Editor key={form.id??form.kind} form={form} context={context??{canCreate:false,zone:profile.zone,participants:[]}}
      status={draft.status} error={formError} saving={busy} change={change} save={()=>void save()} discard={()=>void discard()}/>:<>
      <div className="rk-actions" role="group" aria-label="Tampilan agenda">
        <Button variant={mode==='calendar'?'soft':'quiet'} aria-pressed={mode==='calendar'} onClick={()=>setMode('calendar')}>Kalender</Button>
        <Button variant={mode==='list'?'soft':'quiet'} aria-pressed={mode==='list'} onClick={()=>setMode('list')}>Daftar bulan</Button>
        {independent&&<Button variant={mode==='inbox'?'soft':'quiet'} aria-pressed={mode==='inbox'} onClick={()=>setMode('inbox')}>Pengingat</Button>}
      </div>
      {mode==='inbox'&&independent?<Inbox spaceId={space.id} zone={profile.zone} open={open}/>:<>
        <Panel title={monthLabel(month)} action={<div className="rk-actions">
          <Button variant="quiet" onClick={()=>move(-1)} aria-label="Bulan sebelumnya">‹</Button>
          <Button variant="soft" onClick={()=>{if(month!==today.slice(0,7))setRows(undefined);setMonth(today.slice(0,7));setDay(today)}}>Hari ini</Button>
          <Button variant="quiet" onClick={()=>move(1)} aria-label="Bulan berikutnya">›</Button>
        </div>}>
          {!rows&&!error&&<Loading>Memuat agenda…</Loading>}
          {rows&&mode==='calendar'&&<div className="rk-agenda-calendar" role="group" aria-label={'Kalender '+monthLabel(month)}>
            {['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(name=><span key={name} aria-hidden="true">{name}</span>)}
            {Array.from({length:offset},(_,i)=><span key={'blank'+i} aria-hidden="true"/>)}
            {Array.from({length:Number(monthEnd.slice(-2))},(_,i)=>{
              const date=addDays(monthStart,i), count=days.get(date)?.length??0
              return <button key={date} type="button" aria-pressed={day===date} aria-current={date===today?'date':undefined}
                aria-label={(i+1)+' '+monthLabel(month)+(count?', '+count+' agenda':'')}
                onClick={()=>setDay(date)}>{i+1}{count>0&&<span className="rk-agenda-dot" aria-hidden="true"/>}</button>
            })}
          </div>}
          {rows&&mode==='list'&&renderEntries()}
        </Panel>
        {rows&&mode==='calendar'&&<Panel title={dateLabel(day)}>{renderEntries()}</Panel>}
      </>}
    </>}
    {shown&&<Modal title={confirm?'Konfirmasi penghapusan':shown.entry.title} onClose={()=>{if(!busy){setShown(undefined);setConfirm(false)}}}>
      <div className="rk-agenda rk-stack">
        {error&&<ErrorState>{error}</ErrorState>}
        {confirm?<><p>Pengingat untuk agenda ini juga akan dihentikan.</p>
          <Button busy={busy} onClick={()=>void cancel()}>Ya, hapus</Button>
          <Button variant="quiet" disabled={busy} onClick={()=>setConfirm(false)}>Kembali</Button></>:<>
          <p>{dateLabel(shown.on)}<br/>{scheduleLabel(shown.entry,profile.zone)}</p>
          {shown.entry.zone!==profile.zone&&<p>Zona agenda · {shown.entry.zone}</p>}
          <span>{shown.entry.audience==='private'?'Hanya saya':shown.entry.audience==='family'?'Keluarga':'Peserta pilihan'}</span>
          {shown.entry.canEdit?<div className="rk-actions">
            <Button variant="soft" disabled={!!form||busy} onClick={()=>{setForm(edit(shown.entry));setFormError('');setShown(undefined)}}>Sunting agenda</Button>
            <Button variant="quiet" disabled={busy} onClick={()=>setConfirm(true)}>{shown.entry.kind==='special'?'Hapus hari spesial':'Batalkan agenda'}</Button>
          </div>:shown.entry.kind==='event'&&shown.entry.myResponse&&independent&&<div className="rk-actions" role="group" aria-label="Tanggapan">
            {[['yes','Hadir'],['maybe','Mungkin'],['no','Tidak hadir']].map(([value,label])=>
              <Button key={value} variant="soft" aria-pressed={shown.entry.myResponse===value} disabled={busy}
                onClick={()=>void rsvp(value)}>{label}</Button>)}
          </div>}
        </>}
      </div>
    </Modal>}
  </section>
}

export function AgendaPage({inbox=false}:{inbox?:boolean}){
  return <Protected also={['/agenda','/notifikasi']} stayOnSwitch>{profile=>
    <AppShell profile={profile} section="agenda">{profile.activeSpace&&
      (profile.accountKind==='managed'&&profile.activeSpace.kind==='personal'
        ?<Notice>Agenda pribadi belum tersedia untuk akun kelolaan.</Notice>
        :<Room key={profile.activeSpace.id} profile={profile} space={profile.activeSpace} initialInbox={inbox}/>)}
    </AppShell>}
  </Protected>
}
