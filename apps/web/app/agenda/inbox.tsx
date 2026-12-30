'use client'

import {useEffect,useState} from 'react'
import {Button,ErrorState,Loading,Notice,Panel} from '@rk/ui'
import {protectedRequest,errorText,type Schema} from '../session'
import {category,type Kind} from './calendar-data'

export function Inbox({spaceId,zone,open}:{
  spaceId:string;zone:string;open:(kind:Kind,id:string,on:string)=>Promise<void>
}){
  const path='spaces/'+spaceId+'/notifications'
  const [rows,setRows]=useState<Schema['NotificationPage']['items']>()
  const [preferences,setPreferences]=useState<Schema['AgendaPreferences']['items']>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [attempt,retry]=useState(0)

  useEffect(()=>{
    let active=true
    let running=false
    async function fetchInbox(){
      if(running||document.hidden)return
      running=true
      try {
        const [inbox,prefs]=await Promise.all([
          protectedRequest<Schema['NotificationPage']>(path),
          protectedRequest<Schema['AgendaPreferences']>('me/notification-preferences')
        ])
        if(active){setRows(inbox.items);setPreferences(prefs.items)}
      } catch(failure){
        if(active){setRows(undefined);setError(errorText(failure,'Pengingat belum bisa dimuat.'))}
      } finally {running=false}
    }
    void fetchInbox()
    const timer=setInterval(()=>void fetchInbox(),30000)
    document.addEventListener('visibilitychange',fetchInbox)
    return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',fetchInbox)}
  },[path,attempt])

  async function act(task:()=>Promise<void>){
    if(busy)return
    setBusy(true);setError('')
    try{await task()}
    catch(failure){setError(errorText(failure,'Pengingat sudah tidak tersedia atau ruang telah berubah.'))}
    finally{retry(n=>n+1);setBusy(false)}
  }
  const format=new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:zone})

  return <div className="rk-stack">
    <Panel title="Pengingat">
      {error&&<ErrorState retry={()=>{setError('');retry(n=>n+1)}}>{error}</ErrorState>}
      {!rows&&!error&&<Loading>Memuat pengingat…</Loading>}
      {rows?.length===0&&<Notice>Belum ada pengingat di ruang ini.</Notice>}
      {rows&&rows.length>0&&<ul className="rk-agenda-list">{rows.map(row=><li className="rk-row" key={row.id}>
        <div className="rk-row-main"><strong>{category(row.category)}</strong>
          <small>{format.format(new Date(row.dueAt))}{row.read?'':' · Belum dibaca'}</small>
        </div>
        <div className="rk-row-actions">
          <Button variant="soft" disabled={busy} onClick={()=>void act(async()=>{
            const source=await protectedRequest<Schema['NotificationSource']>(path+'/'+row.id+'/source')
            await open(source.kind,source.id,source.on)
            await protectedRequest(path+'/'+row.id+'/read',undefined,'PUT')
          })}>Buka pengingat</Button>
          <Button variant="quiet" disabled={busy} onClick={()=>void act(async()=>{
            await protectedRequest(path+'/'+row.id,undefined,'DELETE')
          })}>Hapus pengingat</Button>
        </div>
      </li>)}</ul>}
    </Panel>
    <Panel title="Preferensi pengingat">
      {preferences?.map(pref=><label className="rk-check" key={pref.category}>
        <input type="checkbox" checked={pref.enabled} disabled={busy}
          onChange={event=>{
            const enabled=event.target.checked
            void act(async()=>{
              await protectedRequest('me/notification-preferences',{category:pref.category,enabled})
              setPreferences(current=>current?.map(row=>row.category===pref.category?{...row,enabled}:row))
            })
          }}/>
        {category(pref.category)}
      </label>)}
    </Panel>
  </div>
}
