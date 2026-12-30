'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button, ErrorState, Loading, Modal, Toast } from '@rk/ui'
import { ApiError, errorText, identities, protectedRequest, startLink, type Provider, type Schema } from './session'
import { ReauthForm } from './reauth'

export const api=protectedRequest
export type Family=Schema['SpaceDetail']
export function dateText(iso:string,zone:string) {
  return new Intl.DateTimeFormat('id-ID',{dateStyle:'long',timeStyle:'short',timeZone:zone}).format(new Date(iso))+' · '+zone
}
export async function all<T>(path:string) {
  let cursor:string|undefined
  const items:T[]=[]
  do {
    const page:{items:T[],nextCursor?:string}=await api(path+'?limit=100'+(cursor?'&cursor='+encodeURIComponent(cursor):''))
    items.push(...page.items)
    cursor=page.nextCursor
  } while(cursor)
  return items
}

// Reread permissions while the page is open. An older request cannot repopulate a changed route.
export function useResource<T>(path:string,list=false,interval=5000) {
  const router=useRouter()
  const [attempt,setAttempt]=useState(0)
  const refresh=useCallback(()=>setAttempt(n=>n+1),[])
  const [state,setState]=useState<{path:string,data?:T,problem?:string}>()
  useEffect(()=>{
    if(!path) return
    let active=true
    let running=false
    async function load(){
      if(running) return
      running=true
      try{
        const data=list ? await all(path) as T : await api<T>(path)
        if(active) setState({path,data})
      }catch(e){
        if(!active) return
        if(e instanceof ApiError && e.status===401) router.replace('/masuk')
        setState({path,problem:errorText(e,'Data belum bisa dimuat.')})
      }finally{ running=false }
    }
    void load()
    const check=()=>{if(!document.hidden) void load()}
    const timer=interval?setInterval(check,interval):undefined
    window.addEventListener('rk-updated',refresh)
    document.addEventListener('visibilitychange',check)
    return ()=>{active=false; clearInterval(timer); window.removeEventListener('rk-updated',refresh); document.removeEventListener('visibilitychange',check)}
  },[path,attempt,router,list,interval])
  const visible=state?.path===path?state:undefined
  return {data:visible?.data,refresh,placeholder:visible?.problem?
    <ErrorState retry={refresh}>{visible.problem}</ErrorState>:<Loading>Memuat…</Loading>}
}

type Task={title:string,detail:string,action:()=>Promise<unknown>,message:string,origin:HTMLElement|null}
export function useAction(refresh?:()=>void) {
  const [task,setTask]=useState<Task>()
  const [verify,setVerify]=useState<{task:Task,methods:Schema['Identity'][]}>()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [done,setDone]=useState('')
  const mounted=useRef(false)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[])
  const router=useRouter()
  async function run(t:Task) {
    if(busy) return
    setBusy(true); setTask(undefined); setVerify(undefined); setError(''); setDone('')
    try {
      await t.action()
      if(!mounted.current) return
      setDone(t.message)
      window.dispatchEvent(new Event('rk-updated'))
      refresh?.()
    } catch(e) {
      if(!mounted.current) return
      if(e instanceof ApiError && e.code==='REAUTH_REQUIRED'){
        try {setVerify({task:t,methods:(await identities()).items})}
        catch {setError('Verifikasi belum dapat dibuka. Coba lagi.')}
      }else if(e instanceof ApiError && e.status===401) router.replace('/masuk')
      else {setError(errorText(e,'Tindakan belum berhasil. Coba lagi.')); refresh?.()}
    } finally {setBusy(false)}
  }
  function ask(title:string,detail:string,action:Task['action'],message='Perubahan tersimpan.') {
    if(!busy)setTask({title,detail,action,message,origin:document.activeElement as HTMLElement|null})
  }
  const feedback=<>
    {error && <ErrorState>{error}</ErrorState>}{done && <Toast>{done}</Toast>}{busy && <Loading>Memproses…</Loading>}
    {task && <Modal title={task.title} returnFocus={task.origin} onClose={()=>setTask(undefined)}>
      <p>{task.detail}</p><div className="rk-actions"><Button variant="quiet" onClick={()=>setTask(undefined)}>Batal</Button>
        <Button onClick={()=>void run(task)}>Konfirmasi</Button></div>
    </Modal>}
    {verify && <Modal title="Konfirmasi dulu" returnFocus={verify.task.origin} onClose={()=>setVerify(undefined)}>
      <ReauthForm hasPassword={verify.methods.some(i=>i.provider==='email')}
        providers={verify.methods.map(i=>i.provider).filter((p):p is Provider=>p!=='email')}
        onProvider={async provider=>{
          try {
            const auth=await startLink(provider,'reauth')
            sessionStorage.setItem('rk-return-'+auth.state,location.pathname)
            location.assign(auth.authorizationUrl)
          } catch(e) { setVerify(undefined);setError(errorText(e,'Verifikasi belum berhasil.')) }
        }} onDone={()=>void run(verify.task)}/>
    </Modal>}
  </>
  return {ask,busy,feedback}
}
export type Ask=ReturnType<typeof useAction>['ask']
