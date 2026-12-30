'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight, ThemeToggle } from '@rk/ui'
import { destination, resumeSession, type Profile } from './session'

// One lookup per page load, shared by the header and the hero. Signed-out visitors cause no network request.
let lookup:Promise<Profile|undefined>|undefined
function useSignedIn() {
  const [profile,setProfile]=useState<Profile>()
  useEffect(()=>{
    let active=true
    void (lookup ??= resumeSession()).then(found=>{ if (active) setProfile(found) })
    return ()=>{active=false}
  },[])
  return profile
}

export function HomeNav() {
  const profile=useSignedIn()
  return <nav className="rk-nav" aria-label="Akun"><ThemeToggle/>
    {profile ? <Link className="rk-btn rk-primary" href={destination(profile)}>Buka ruangmu</Link> : <>
      <Link className="rk-btn rk-quiet" href="/masuk">Masuk</Link>
      <Link className="rk-btn rk-primary" href="/daftar">Daftar</Link></>}
  </nav>
}

export function HeroActions() {
  const profile=useSignedIn()
  return <div className="row">
    <Link className="rk-btn rk-primary" href={profile ? destination(profile) : '/daftar'}>{profile ? 'Buka ruangmu' : 'Mulai gratis'} <ArrowRight/></Link>
    <Link className="rk-btn rk-quiet" href="/demo" prefetch={false}>Jelajahi demo</Link>
  </div>
}
