'use client'

import {useEffect,useRef,useState,type FormEvent} from 'react'
import Link from 'next/link'
import {Button,Panel,Notice,Input,ErrorState,Loading,Modal} from '@rk/ui'
import {AppShell} from '../shell'
import {Protected} from '../protected'
import {protectedRequest,identities,startLink,ApiError,type Schema} from '../session'
import {ReauthForm} from '../reauth'
import {enroll,unlock,recoveryKey,encryptEntry,decryptEntry,type Keys} from '../vault-client'
import {useDiaryDraft,type Entry} from './diary-draft'
import {challenge,vaultRequest} from './vault-request'
import {Mood} from './mood'
import {ShareEditor,SharedDiary} from './sharing'
import {Reflection,useReflection} from './reflection'

const request=protectedRequest
const lock=()=>request('me/vault',undefined,'DELETE')
const today=(zone:string)=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(new Date())

async function diary(keys:Keys,action:'list'|'create'|'update'|'delete',id:string|null=null,revision:number|null=null,ciphertext:string|null=null) {
  const headers:Record<string,string>={}
  if(action==='delete')headers['X-Diary-Revision']=String(revision)
  const body=action==='create'?{id,ciphertext}:action==='update'?{revision,ciphertext}:undefined
  const method={list:'GET',create:'POST',update:'PUT',delete:'DELETE'}[action]
  const path='me/diaries'+(id&&action!=='create'?'/'+id:'')
  return vaultRequest<Schema['PrivateDiaryPage']>(keys,['diary',action,id,revision,ciphertext],path,method,body,headers)
}

function Journal({keys,zone,spaceId,close}:{keys:Keys;zone:string;spaceId:string;close:()=>void}) {
  const [entries,setEntries]=useState<Entry[]>()
  const [edit,setEdit]=useState<Entry>()
  const [query,setQuery]=useState('')
  const [remove,setRemove]=useState<Entry>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [retry,setRetry]=useState(0)
  const [moodDay,setMoodDay]=useState<string>()
  const [shared,setShared]=useState(false)
  const [share,setShare]=useState<Entry>()
  const [reflection,setReflection]=useState<Entry|true>()
  const reflectionState=useReflection(keys)
  const draft=useDiaryDraft(keys,spaceId,close)
  useEffect(()=>{if(draft.initial)setEdit(draft.initial)},[draft.initial])
  useEffect(()=>{
    let active=true
    async function read(){
      const {items}=await diary(keys,'list')
      const opened=await Promise.all(items.map(async item=>{
        const data=JSON.parse(await decryptEntry(keys,item.id,item.revision,item.ciphertext))
        if(typeof data.text!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(data.day))throw Error()
        return {id:item.id,revision:item.revision,day:data.day,text:data.text}
      }))
      if(active)setEntries(opened)
    }
    void read().catch(failure=>{
      if(!active)return
      if(failure instanceof ApiError&&[401,403].includes(failure.status))close()
      else setError('Diary tidak bisa dibuka. Kunci lalu buka lagi untuk memeriksa akses.')
    })
    return ()=>{active=false}
  },[keys,retry])
  async function save(item:Entry,erase=false){
    if(busy)return
    setBusy(true);setError('');setMessage('')
    try {
      if(erase) await diary(keys,'delete',item.id,item.revision)
      else {
        const cipher=await encryptEntry(keys,item.id,item.revision+1,JSON.stringify({text:item.text,day:item.day}))
        if(cipher.length>65536)throw Error()
        await diary(keys,item.revision?'update':'create',item.id,item.revision||null,cipher)
        void reflectionState.run({...item,revision:item.revision+1}).catch(()=>{})
      }
      setEdit(undefined);setRemove(undefined);setMessage(erase?'Entri dihapus.':'Entri tersimpan.')
      setRetry(n=>n+1)
      if(!erase)await draft.discard().catch(()=>setError('Entri tersimpan. Draf belum bisa dihapus.'))
    }catch(e){
      setRemove(undefined)
      if(e instanceof ApiError&&[401,403].includes(e.status))close()
      else setError(e instanceof ApiError&&e.status===409?'Entri sudah berubah. Salin tulisanmu sebelum memuat ulang.':'Belum tersimpan. Coba lagi.')
    }finally{setBusy(false)}
  }
  function change(item:Entry){
    setEdit(item)
    draft.change(item)
  }
  async function discard(){
    setBusy(true)
    try { await draft.discard();setEdit(undefined);setError('') }
    catch(failure){
      if(failure instanceof ApiError&&[401,403].includes(failure.status))close()
      else setError('Draf belum bisa dibuang. Muat ulang jika draf berubah di tab lain.')
    }finally{setBusy(false)}
  }
  async function lockAndSave(){
    setBusy(true)
    try { await draft.flush();close() }
    catch { setError('Draf belum tersimpan. Coba lagi atau pilih Kunci sekarang untuk menutup tulisan.');setBusy(false) }
  }
  const results=entries?.filter(x=>x.text.toLocaleLowerCase('id').includes(query.trim().toLocaleLowerCase('id')))
  const currentEntry=edit&&entries?.find(item=>item.id===edit.id)
  const stale=edit&&entries&&(currentEntry?.revision??0)!==edit.revision
  return <div className="rk-stack">
    <div className="rk-actions"><Button variant="soft" disabled={busy} onClick={()=>void lockAndSave()}>Kunci Vault</Button>
      {!shared&&<Button variant="soft" disabled={busy||!!edit} onClick={()=>setMoodDay(moodDay?undefined:today(zone))}>{moodDay?'Kembali ke diary':'Mood pribadi'}</Button>}
      {!moodDay&&<Button variant="soft" disabled={busy||!!edit} onClick={()=>setShared(!shared)}>{shared?'Kembali ke diary':'Diary bersama'}</Button>}
      {!moodDay&&!shared&&!edit&&<Button variant="quiet" onClick={()=>setReflection(true)}>Pengaturan refleksi</Button>}
      {draft.error&&edit&&<Button variant="quiet" onClick={close}>Kunci sekarang</Button>}
      {!moodDay&&!shared&&<Button disabled={busy||!entries||!draft.ready||!!edit} onClick={()=>{setMessage('');setEdit({id:crypto.randomUUID(),text:'',day:today(zone),revision:0})}}>Tulis diary</Button>}</div>
    {error&&<ErrorState>{error}</ErrorState>}{message&&<p role="status">{message}</p>}
    {draft.error&&<ErrorState retry={edit?()=>void draft.flush().catch(()=>{}):undefined}>{draft.error}</ErrorState>}
    {draft.status&&<p role="status">{draft.status}</p>}
    {shared?<SharedDiary keys={keys} lock={close}/>:moodDay?<Mood key={moodDay} keys={keys} today={today(zone)} selected={moodDay} close={close}/>:edit?<Panel title={edit.revision?'Sunting entri':'Tentang hari ini'}>
      <form className="rk-stack" onSubmit={event=>{event.preventDefault();void save(edit)}}>
        {stale&&<Notice>Entri sudah berubah sejak draf dibuat. Salin tulisanmu sebelum membuang draf.</Notice>}
        <Input type="date" label="Tanggal" required disabled={busy} max={today(zone)} value={edit.day} onChange={e=>change({...edit,day:e.target.value})}/>
        <div className="rk-field"><label htmlFor="diary-body">Tulisanmu</label>
          <textarea id="diary-body" autoFocus autoComplete="off" spellCheck={false} maxLength={8000} required rows={8}
            disabled={busy} value={edit.text} onChange={e=>change({...edit,text:e.target.value})}/></div>
        <div className="rk-actions"><Button type="submit" busy={busy} disabled={!entries||!!stale||!edit.text.trim()}>Simpan entri</Button>
          <Button variant="quiet" disabled={busy} onClick={()=>void discard()}>Buang draf</Button></div>
      </form>
    </Panel>:!entries?(!error&&<Loading>Menyiapkan diary…</Loading>):<>
      <Input label="Cari di diary" type="search" autoComplete="off" value={query} onChange={e=>setQuery(e.target.value)}/>
      {!results?.length&&<Notice>{entries.length?'Tidak ada tulisan yang cocok.':'Belum ada entri. Mulai dengan satu hal kecil hari ini.'}</Notice>}
      {results?.map(item=><Panel key={item.id} title={item.day}>
        <p className="rk-diary-text">{item.text}</p>
        <div className="rk-actions"><Button variant="soft" disabled={!draft.ready} onClick={()=>setEdit(item)}>Sunting</Button>
          <Button variant="quiet" onClick={()=>setMoodDay(item.day)}>Mood pada tanggal ini</Button>
          <Button variant="quiet" onClick={()=>setShare(item)}>Atur pembaca</Button>
          <Button variant="quiet" onClick={()=>setReflection(item)}>Refleksi entri</Button>
          <Button variant="quiet" onClick={()=>setRemove(item)}>Hapus</Button></div>
      </Panel>)}
    </>}
    {remove&&<Modal title="Hapus entri ini?" onClose={()=>setRemove(undefined)}>
      <p>Entri akan hilang dari diary. Tindakan ini tidak bisa dibatalkan.</p>
      <Button busy={busy} onClick={()=>void save(remove,true)}>Hapus entri</Button>
      <Button variant="quiet" onClick={()=>setRemove(undefined)}>Batal</Button>
    </Modal>}
    {share&&<ShareEditor keys={keys} entry={share} dismiss={()=>setShare(undefined)} lock={close}/>}
    {reflection&&<Reflection keys={keys} state={reflectionState} entry={reflection===true?undefined:reflection}
      dismiss={()=>setReflection(undefined)}/>}
  </div>
}

function Vault({zone,spaceId}:{zone:string;spaceId:string}) {
  const [exists,setExists]=useState<boolean>()
  const [keys,setKeys]=useState<Keys>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [backup,setBackup]=useState('')
  const [mode,setMode]=useState<'open'|'rotate'|'recovery'>('open')
  const [methods,setMethods]=useState<Schema['Identity'][]>()
  const generation=useRef(0)
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  const form=useRef<HTMLFormElement>(null)
  function close(){
    generation.current++
    clearTimeout(timer.current)
    setKeys(undefined);setBackup('');setMode('open');setBusy(false);setMethods(undefined)
    form.current?.reset()
    void lock().catch(()=>setError('Tampilan terkunci. Server belum mengonfirmasi penguncian.'))
  }
  useEffect(()=>{
    let active=true
    void challenge('open').then(s=>{if(active)setExists(s.exists)}).catch(()=>{if(active)setError('Vault belum tersedia untuk akun ini.')})
    const hide=()=>{if(document.hidden)close()}
    window.addEventListener('pagehide',close)
    document.addEventListener('visibilitychange',hide)
    return ()=>{
      active=false;generation.current++;clearTimeout(timer.current)
      window.removeEventListener('pagehide',close)
      document.removeEventListener('visibilitychange',hide)
      void lock().catch(()=>{})
    }
  },[])
  useEffect(()=>{
    if(!keys)return
    const activity=()=>{
      clearTimeout(timer.current)
      timer.current=setTimeout(close,900000)
    }
    activity()
    window.addEventListener('keydown',activity)
    window.addEventListener('pointerdown',activity)
    return ()=>{
      clearTimeout(timer.current)
      window.removeEventListener('keydown',activity)
      window.removeEventListener('pointerdown',activity)
    }
  },[keys])
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy)return
    const epoch=generation.current
    const data=new FormData(event.currentTarget)
    const secret=String(data.get('secret')??'')
    const next=String(data.get('next')??'')
    if((!exists||mode!=='open')&&String(data.get('confirm'))!==(exists?next:secret)){
      setError('Ulangi frasa yang sama.');return
    }
    setError('');setMessage('');setBusy(true)
    try {
      const status=await challenge(!exists?'create':mode==='open'?'open':'rotate')
      if(!exists){
        const proof=await enroll(status,secret,backup)
        if(epoch!==generation.current)return
        await request('me/vault/create',proof,'POST')
        setExists(true);setMessage('Vault dibuat. Masukkan frasa Vault untuk membuka diary.')
      }else{
        const result=await unlock(status,secret,mode==='recovery'?'recovery':'pass',next||undefined,backup||undefined)
        if(epoch!==generation.current)return
        await request('me/vault/open',result.proof,'POST')
        if(epoch!==generation.current)return
        if(result.keys)setKeys(result.keys)
        else setMessage('Frasa Vault diganti. Buka kembali dengan frasa baru.')
      }
      setBackup('');setMode('open');form.current?.reset()
    } catch(e){
      if(epoch!==generation.current)return
      if(!exists&&e instanceof ApiError&&e.status===403){
        form.current?.reset()
        setBackup('')
        try{setMethods((await identities()).items)}catch{setError('Verifikasi belum tersedia.')}
      }else setError(e instanceof ApiError&&e.status===409?'Vault sudah ada. Muat ulang halaman.':'Periksa frasa, kunci pemulihan dan sesi. Frasa minimal 12 karakter, maksimal 96 bita dan bukan PIN.')
    }finally{if(epoch===generation.current)setBusy(false)}
  }
  const setting=!exists||mode!=='open'
  return <>
    <h1>Diary pribadi</h1>
    {error&&<ErrorState>{error}</ErrorState>}{message&&<p role="status">{message}</p>}
    {keys?<Journal keys={keys} zone={zone} spaceId={spaceId} close={close}/>:exists===undefined?(!error&&<Loading>Memeriksa Vault…</Loading>):
      <Panel title={!exists?'Buat Vault':mode==='open'?'Buka Vault':mode==='rotate'?'Ganti frasa Vault':'Pulihkan Vault'}>
        <p>Gunakan frasa khusus Vault. Jika frasa dan kunci pemulihan hilang, diary lama tidak bisa dibuka kembali.</p>
        {!exists&&<Button variant="soft" onClick={async()=>setMethods((await identities()).items)}>Verifikasi akun</Button>}
        <form key={mode+String(exists)} ref={form} className="rk-stack" method="post" onSubmit={submit} autoComplete="off">
          <Input label={mode==='recovery'?'Kunci pemulihan':mode==='rotate'?'Frasa lama':'Frasa Vault'} type="password" name="secret" required autoComplete="off"/>
          {setting&&<>
            {exists&&<Input label="Frasa baru" type="password" name="next" required autoComplete="off"/>}
            <Input label="Ulangi frasa" type="password" name="confirm" required autoComplete="off"/>
            {backup?<><Notice>Catat kunci ini di tempat aman. Kunci hanya ditampilkan sekarang.</Notice>
              <code className="rk-diary-text">{backup}</code>
              <label><input type="checkbox" required/> Saya sudah mencatat kunci</label></>:
              <Button variant="soft" onClick={()=>setBackup(recoveryKey())}>Buat kunci pemulihan</Button>}
            {exists&&<p>Penggantian frasa mencabut akses semua perangkat dan membatalkan kunci pemulihan lama. Buat kunci baru bila diperlukan.</p>}
          </>}
          <Button busy={busy} type="submit">{!exists?'Buat Vault':setting?'Simpan frasa baru':'Buka Vault'}</Button>
          {exists&&<div className="rk-actions">
            {mode==='open'?<><Button variant="quiet" onClick={()=>setMode('rotate')}>Ganti frasa</Button>
              <Button variant="quiet" onClick={()=>setMode('recovery')}>Gunakan kunci pemulihan</Button></>:
              <Button variant="quiet" onClick={()=>{setBackup('');setMode('open')}}>Kembali</Button>}
          </div>}
        </form>
      </Panel>}
    {methods&&<Modal title="Verifikasi akun" onClose={()=>setMethods(undefined)}>
      <ReauthForm hasPassword={methods.some(x=>x.provider==='email')} providers={methods.map(x=>x.provider).filter(p=>p!=='email')}
        onDone={()=>{setMethods(undefined);setMessage('Akun terverifikasi. Buat Vault dalam 5 menit.')}}
        onProvider={async provider=>{
          const auth=await startLink(provider,'reauth')
          sessionStorage.setItem('rk-return-'+auth.state,'/diary')
          location.assign(auth.authorizationUrl)
        }}/>
    </Modal>}
  </>
}

export default function PersonalDiary(){
  return <Protected also={['/diary']}>{profile=><AppShell profile={profile} section="diary">
    {profile.accountKind==='independent'&&profile.activeSpace?.kind==='personal'?<Vault key={profile.activeSpace.id} zone={profile.zone} spaceId={profile.activeSpace.id}/>:
      <Notice>Diary hanya tersedia di ruang pribadi akun mandiri. <Link href="/ruang">Pilih ruang</Link></Notice>}
  </AppShell>}</Protected>
}
