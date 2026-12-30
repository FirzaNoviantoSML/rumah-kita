'use client'

import Link from 'next/link'
import { useCallback, useEffect, useId, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { AccountMenu, BookOpen, BottomNavigation, Brand, CalendarDays, ChevronDown, ErrorState, House, Loading,
  Menu, Sidebar, ThemeToggle, type LinkRenderer, type NavItem } from '@rk/ui'
import { flushDraft } from './draft'
import { ApiError, errorText, logout, spaces, type Profile, type Schema } from './session'

type Space=Schema['Space']
export const kindLabel:Record<Space['kind'],string>={personal:'Ruang pribadi',core:'Keluarga inti',extended:'Keluarga besar'}
export const roomPath=(space:Space)=>space.kind==='personal' ? '/saya' : '/keluarga/'+space.id

// Next.js renders the links, so @rk/ui never imports the router.
const renderLink:LinkRenderer=({href,className,current,children})=>
  <Link href={href} className={className} aria-current={current ? 'page' : undefined}>{children}</Link>

function navigation(space:Space,section:'home'|'account'|'family'|'diary'|'agenda',independent:boolean):NavItem[] {
  return [
    {key:'home',label:'Beranda',icon:<House aria-hidden="true"/>,href:roomPath(space),current:section==='home'},
    {key:'agenda',label:'Agenda',href:independent||space.kind!=='personal'?'/agenda':undefined,
      current:section==='agenda',icon:<CalendarDays aria-hidden="true"/>},
    {key:'journal',label:'Jurnal',href:space.kind==='personal'&&independent?'/diary':undefined,
      current:section==='diary',icon:<BookOpen aria-hidden="true"/>},
    {key:'more',label:'Ruang',href:'/ruang',icon:<Menu aria-hidden="true"/>}
  ]
}

export function useSpaces() {
  const router=useRouter()
  const [items,setItems]=useState<Space[]>()
  const [failed,setFailed]=useState('')
  const [attempt,setAttempt]=useState(0)
  useEffect(()=>{
    let active=true
    let running=false
    async function load() {
      if(running) return
      running=true
      try {
        const all:Space[]=[]
        let cursor:string|undefined
        do {
          const page=await spaces(cursor)
          all.push(...page.items)
          cursor=page.nextCursor
        } while (cursor)
        if (active) { setItems(all); setFailed('') }
      } catch(error) {
        if (!active) return
        if (error instanceof ApiError && error.status===401) router.replace('/masuk')
        else setFailed(errorText(error,'Daftar ruang belum bisa dimuat.'))
      } finally {running=false}
    }
    void load()
    const check=()=>{if(!document.hidden)void load()}
    const timer=setInterval(check,10000)
    document.addEventListener('visibilitychange',check)
    return ()=>{active=false; clearInterval(timer); document.removeEventListener('visibilitychange',check)}
  },[attempt,router])
  const reload=useCallback(()=>{ setFailed(''); setItems(undefined); setAttempt(n=>n+1) },[])
  return {items,failed,reload}
}

type SpaceState=ReturnType<typeof useSpaces>

function SpacePicker({current,label,state}:{current:Space,label:string,state:SpaceState}) {
  const {items,failed,reload}=state
  const id=useId()
  function pick(spaceId:string) {
    if (spaceId===current.id) return
    const save=flushDraft()
    if(save && !window.confirm('Simpan draf privat di ruang asal lalu pindah? Pilih Batal untuk tetap di sini.')) return
    window.dispatchEvent(new CustomEvent('rk-switch',{detail:{id:spaceId,save}}))
  }
  return <div className="rk-picker">
    <label htmlFor={id} className="rk-sr">{label}</label>
    <div className="rk-select">
      <select id={id} value={current.id} disabled={!items} onChange={e=>void pick(e.target.value)}>
        {(items ?? [current]).map(space=><option key={space.id} value={space.id}>{space.label}</option>)}
      </select>
      <ChevronDown aria-hidden="true"/>
    </div>
    {!items && !failed && <Loading>Memuat ruang…</Loading>}
    {failed && <ErrorState retry={reload}>{failed}</ErrorState>}
  </div>
}

function UserMenu({profile}:{profile:Profile}) {
  const router=useRouter()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function leave() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await logout()
      router.replace('/masuk')
    } catch(failure) {
      setBusy(false)
      setError(errorText(failure,'Belum bisa keluar. Coba lagi.'))
    }
  }
  const name=profile.hideName ? 'Akunku' : profile.displayName
  return <AccountMenu name={name} initial={profile.hideName ? 'A' : profile.displayName}
    triggerLabel={'Menu akun '+name} detail={'Zona waktu '+profile.zone} busy={busy} error={error} onSignOut={leave}
    items={<><Link href="/ruang">Semua ruang</Link>{profile.accountKind==='managed'?<Link href="/akun/pin">Ganti PIN</Link>:<Link href="/akun">Pengaturan akun</Link>}</>}>
    <ThemeToggle/>
  </AccountMenu>
}

export function AppShell({profile,section='home',children}:{profile:Profile,section?:'home'|'account'|'family'|'diary'|'agenda',children:ReactNode}) {
  const room=profile.activeSpace
  const state=useSpaces()
  const [drawer,setDrawer]=useState(false)
  const closeDrawer=useCallback(()=>setDrawer(false),[])
  if (!room) return null
  const items=navigation(room,section,profile.accountKind==='independent')
  const today=new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:profile.zone}).format(new Date())
  return <div className="rk-shell">
    <a className="rk-skip" href="#main">Lewati ke konten</a>
    <Sidebar open={drawer} onClose={closeDrawer} items={items} renderLink={renderLink}
      space={<SpacePicker current={room} label="Ruang aktif" state={state}/>}
      footer={<><ThemeToggle/><small>Tahap awal · fitur dirilis bertahap</small></>}/>
    <div className="rk-main">
      <header className="rk-bar">
        <button type="button" className="rk-btn rk-quiet rk-burger" aria-label="Buka menu"
          aria-expanded={drawer} aria-controls="rk-side" onClick={()=>setDrawer(true)}><Menu/></button>
        <span className="rk-bar-brand"><Brand/></span>
        <div className="rk-bar-picker"><SpacePicker current={room} label="Ruang aktif" state={state}/></div>
        <p className="rk-crumb"><strong>{room.label}</strong><span aria-hidden="true"> / </span><span>{section==='account' ? 'Pengaturan akun' : section==='family'?'Keluarga':section==='diary'?'Diary':section==='agenda'?'Agenda':'Beranda'}</span></p>
        <time className="rk-date">{today}</time>
        <UserMenu profile={profile}/>
      </header>
      <main id="main" tabIndex={-1} className="rk-content">{children}</main>
    </div>
    <BottomNavigation items={items} renderLink={renderLink}/>
  </div>
}
