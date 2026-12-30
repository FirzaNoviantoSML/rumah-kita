'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { ErrorState, Loading } from '@rk/ui'
import { ApiError, chooseSpace, destination, errorText, loadProfile, watchSession, type Profile } from './session'

/**
 * Loads the profile from the server for every protected page. `also` lists extra paths that
 * a completed profile may open (for example the one-time space picker after onboarding).
 */
export function Protected({children,also=[],stayOnSwitch=false}:{
  children:(profile:Profile)=>ReactNode;also?:string[];stayOnSwitch?:boolean
}) {
  const router=useRouter()
  const path=usePathname()
  const [profile,setProfile]=useState<Profile>()
  const [failed,setFailed]=useState(false)
  const [notice,setNotice]=useState('')
  const [saving,setSaving]=useState(false)
  const [attempt,retry]=useState(0)
  useEffect(()=>{
    let active=true
    let request=0
    let entered=false
    let switching=false
    let checking=false
    async function check() {
      if (switching || checking) return
      checking=true
      const mine=++request
      setFailed(false)
      setNotice('')
      try {
        const current=await loadProfile()
        if (!active || mine!==request) return
        const family=/^\/keluarga\/([a-f0-9-]{36})(?:\/|$)/i.exec(path)?.[1]
        if (family && current.onboardingCompleted && current.activeSpace?.id!==family && !entered) {
          try {current.activeSpace=await chooseSpace(family)}
          catch(error) {
            if(!(error instanceof ApiError) || ![400,404].includes(error.status)) throw error
            router.replace(destination(current))
            return
          }
          if(!active || mine!==request) return
        }
        entered=true
        const target=destination(current)
        const allowed=current.onboardingCompleted && (also.includes(path) || (!!family && current.activeSpace?.id===family))
        if (path!==target && !allowed) {
          setProfile(undefined)
          router.replace(target)
        } else if (current.onboardingCompleted && !current.activeSpace) {
          setProfile(undefined)
          setFailed(true)
        } else setProfile(current)
      } catch(error) {
        if (!active || mine!==request) return
        setProfile(undefined)
        if (error instanceof ApiError && [401,403].includes(error.status)) {
          if (/^\/keluarga\/[0-9a-f-]{36}(?:\/(?:anggota(?:\/[0-9a-f-]{36})?|anak(?:\/[0-9a-f-]{36})?|pengaturan|peran|undangan))?$/.test(path))
            sessionStorage.setItem('rk-family-link',path)
          router.replace('/masuk')
        }
        else {
          // Only rate limiting gets its own wording. Other failures keep the generic message.
          if (error instanceof ApiError && error.status===429) setNotice(errorText(error,''))
          setFailed(true)
        }
      }
      finally { checking=false }
    }
    const switchRoom=(event:Event)=>{
      if(switching) return
      switching=true
      ++request
      const {id,save}=(event as CustomEvent<{id:string,save?:()=>Promise<void>}>).detail
      void (async()=>{
        try {
          if(save) {
            setSaving(true)
            try { await save() }
            catch {
              switching=false
              setSaving(false)
              setNotice('Draf belum tersimpan. Kamu tetap di ruang asal.')
              return
            }
          }
          if(!active) return
          setProfile(undefined)
          setSaving(false)
          const target=await chooseSpace(id)
          if(stayOnSwitch) {
            const current=await loadProfile()
            if(active) {setProfile(current);switching=false}
          } else if(active) router.replace(target.kind==='personal'?'/saya':'/keluarga/'+target.id)
        } catch {
          if(!active) return
          setNotice('Perpindahan dibatalkan. Periksa koneksi dan akses ruang.')
          setFailed(true)
        }
      })()
    }
    window.addEventListener('rk-switch',switchRoom)
    const hide=()=>{ ++request; setProfile(undefined) }
    window.addEventListener('pagehide',hide)
    window.addEventListener('rk-left',hide)
    void check()
    const checkVisible=()=>{ if (!document.hidden) void check() }
    const restore=(e:PageTransitionEvent)=>{if(e.persisted) void check()}
    window.addEventListener('pageshow',restore)
    document.addEventListener('visibilitychange',checkVisible)
    const timer=setInterval(checkVisible, 5000)
    return ()=>{
      active=false
      clearInterval(timer)
      window.removeEventListener('rk-switch',switchRoom)
      window.removeEventListener('pagehide',hide)
      window.removeEventListener('rk-left',hide)
      window.removeEventListener('pageshow',restore)
      document.removeEventListener('visibilitychange',checkVisible)
    }
    // `also` is a static list per page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[attempt,path,router,stayOnSwitch])
  // Another tab signed out: leave. Another tab signed in: ask the server who we are now.
  useEffect(()=>watchSession(signal=>{
    if (signal==='signed-out') {
      setProfile(undefined)
      router.replace('/masuk')
    } else { setProfile(undefined); retry(n=>n+1) }
  }),[router])
  if (profile) return <>
    {saving && <main className="waiting"><Loading>Menyimpan draf di ruang asal…</Loading></main>}
    {notice && <ErrorState>{notice}</ErrorState>}
    <div style={{display:saving?'none':'contents'}}>{children(profile)}</div>
  </>
  return <main className="waiting">{failed?
    <ErrorState retry={()=>retry(attempt+1)}>{notice || 'Ruangmu belum dapat dibuka.'}</ErrorState>:
    <Loading>Menyiapkan ruangmu…</Loading>}</main>
}
