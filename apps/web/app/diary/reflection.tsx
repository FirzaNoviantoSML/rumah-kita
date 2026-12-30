import {useEffect,useRef,useState} from 'react'
import {Button,ErrorState,Loading,Modal,Notice} from '@rk/ui'
import {ApiError,type Schema} from '../session'
import {openPrivate,sealPrivate,type Keys} from '../vault-client'
import type {Entry} from './diary-draft'
import {vaultRequest} from './vault-request'

type Consent=Schema['DiaryReflectionConsent']
const consentPath='me/consents/reflection'
const domain='rk-reflection-mock-v1'

function reflectRequest<T>(keys:Keys,action:string,path:string,method='GET',entry:string|null=null,
  binding:unknown=null,body?:unknown){
  return vaultRequest<T>(keys,['reflection',action,entry,binding],path,method,body)
}

async function mockReflection(text:string,signal:AbortSignal){
  await new Promise<void>(resolve=>setTimeout(resolve,50))
  signal.throwIfAborted()
  return text.trim().split(/\s+/).length>40
    ?'Pilih satu bagian dari tulisanmu yang ingin kamu ingat. Apa yang membuat bagian itu berarti bagimu?'
    :'Apa satu hal dari tulisan ini yang ingin kamu catat kembali besok?'
}

export function useReflection(keys:Keys) {
  const [consent,setConsent]=useState<Consent>()
  const [version,refresh]=useState(0)
  const [error,setError]=useState('')
  const lifecycle=useRef<AbortController|null>(null)

  useEffect(()=>{
    const scope=new AbortController()
    lifecycle.current=scope
    void reflectRequest<Consent>(keys,'get-consent',consentPath)
      .then(value=>{if(!scope.signal.aborted)setConsent(value)})
      .catch(()=>{if(!scope.signal.aborted)setError('Pengaturan refleksi belum bisa dimuat.')})
    return ()=>scope.abort()
  },[keys])

  async function update(enabled:boolean) {
    if(!consent)return
    if(enabled){
      setConsent(await reflectRequest<Consent>(keys,'grant',consentPath,'PUT',
        null,[consent.policyVersion],{policyVersion:consent.policyVersion}))
    }else{
      await reflectRequest(keys,'revoke',consentPath,'DELETE')
      setConsent({...consent,consentId:null})
    }
    setError('')
    refresh(n=>n+1)
  }

  async function run(entry:Entry) {
    const signal=lifecycle.current?.signal
    if(!signal||signal.aborted)return
    const current=await reflectRequest<Consent>(keys,'get-consent',consentPath)
    signal.throwIfAborted()
    setConsent(current)
    const {consentId}=current
    if(!consentId)return
    const path='me/diaries/'+entry.id+'/reflection'
    const {id,revision,text}=entry
    const {attempt}=await reflectRequest<Schema['DiaryReflectionClaimed']>(keys,'claim',path+'/retry',
      'POST',id,[revision,consentId],{revision,consentId})
    let ciphertext:string|null=null
    try{
      const result=await mockReflection(text,signal)
      ciphertext=await sealPrivate(keys,domain,[id,revision,consentId,attempt],result)
    }catch{
      // Commit a failed attempt only if this Vault is still open.
    }
    signal.throwIfAborted()
    await reflectRequest(keys,'complete',path,'PUT',id,[revision,consentId,attempt,ciphertext],
      {revision,consentId,attempt,ciphertext})
    if(!signal.aborted)refresh(n=>n+1)
  }
  return {consent,error,version,update,run}
}

export function Reflection({keys,state,entry,dismiss}:{
  keys:Keys;state:ReturnType<typeof useReflection>;entry?:Entry;dismiss:()=>void
}) {
  const [checked,setChecked]=useState(false)
  const [result,setResult]=useState('')
  const [display,setDisplay]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [attempt,retry]=useState(0)
  const consentId=state.consent?.consentId
  useEffect(()=>{
    if(!entry||!consentId){setResult('');setDisplay('');return}
    let active=true
    let running=false
    async function read(){
      if(!entry||running)return
      running=true
      try {
        const value=await reflectRequest<Schema['DiaryReflectionState']>(
          keys,'read','me/diaries/'+entry.id+'/reflection','GET',entry.id)
        const text=value.status==='ready'&&value.ciphertext&&value.consentId===consentId&&value.revision===entry.revision
          ?await openPrivate(keys,domain,[entry.id,value.revision,consentId,value.attempt],value.ciphertext):''
        if(active){setResult(text);setDisplay(value.status)}
      }catch(failure){
        if(active){
          setResult('')
          setDisplay('')
          setError(failure instanceof ApiError&&failure.code==='REFLECTION_CONSENT_REQUIRED'
            ?'Izin refleksi sudah dicabut.':'Refleksi belum bisa dibuka.')
        }
      }finally{running=false}
    }
    void read()
    const timer=setInterval(()=>void read(),15000)
    return ()=>{active=false;clearInterval(timer)}
  },[keys,entry,consentId,state.version,attempt])

  async function act(action:()=>Promise<void>){
    setBusy(true);setError('')
    try{await action();retry(n=>n+1)}
    catch{setError('Refleksi belum dapat diproses. Periksa akses Vault dan persetujuanmu.')}
    finally{setBusy(false)}
  }

  return <Modal title={entry?'Refleksi entri':'Pengaturan refleksi'} onClose={()=>{if(!busy)dismiss()}}>
    <Notice>Refleksi uji bersifat opsional, berjalan di browser, dan hasilnya hanya terlihat oleh penulis. Gunakan tulisan fiktif. Persetujuan dapat dicabut kapan saja.</Notice>
    {(error||state.error)&&<ErrorState>{error||state.error}</ErrorState>}
    {!state.consent&&!state.error&&<Loading>Memeriksa persetujuan…</Loading>}
    {state.consent&&<div className="rk-stack">
      {!consentId?<><label className="rk-check"><input type="checkbox" checked={checked}
        onChange={event=>setChecked(event.target.checked)}/> Saya setuju diary saya diproses oleh refleksi uji ({state.consent.policyVersion}).</label>
        <Button disabled={!checked} busy={busy} onClick={()=>void act(()=>state.update(true))}>Aktifkan refleksi uji</Button></>:
        <Button variant="quiet" busy={busy} onClick={()=>void act(()=>state.update(false))}>Cabut persetujuan dan hapus refleksi</Button>}
      {entry&&consentId&&<>
        {result&&<p className="rk-diary-text" role="status">{result}</p>}
        {display==='pending'&&<Loading>Menyiapkan refleksi…</Loading>}
        {display==='failed'&&<ErrorState>Refleksi gagal. Entri tetap tersimpan.</ErrorState>}
        {['empty','failed','discarded'].includes(display)&&
          <Button busy={busy} onClick={()=>void act(()=>state.run(entry))}>{display==='failed'?'Coba lagi':'Buat refleksi uji'}</Button>}
      </>}
    </div>}
  </Modal>
}
