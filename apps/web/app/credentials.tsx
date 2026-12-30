'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, AuthLayout, Button, Divider, ErrorState, Input, PasswordInput, SocialButton, Toast } from '@rk/ui'
import { authenticate, signedInPath, destination, errorText, register, resumeSession, startSocial, takeNotice, watchSession, type Provider } from './session'

export function checkName(value:string) {
  const size=Array.from(value.trim()).length
  return size>0 && size<=100 && !/[\x00-\x1f\x7f]/.test(value.trim())
}

type Fields='displayName'|'email'|'password'|'confirmPassword'

export function Credentials({signup=false}:{signup?:boolean}) {
  const router=useRouter()
  const form=useRef<HTMLFormElement>(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [problems,setProblems]=useState<Partial<Record<Fields,string>>>({})
  const [social,setSocial]=useState<Provider>()
  const [notice,setNotice]=useState<string>()
  // A browser that already has a valid session goes straight to its space.
  useEffect(()=>{
    let active=true
    setNotice(takeNotice())
    const resume=()=>void resumeSession().then(profile=>{ if (active && profile) router.replace(destination(profile)) })
    resume()
    // Another tab just signed in: pick up that session instead of asking again.
    const stop=watchSession(signal=>{ if (signal==='signed-in') resume() })
    return ()=>{active=false;stop()}
  },[router])
  async function continueWith(provider:Provider) {
    if (busy || social) return
    setSocial(provider)
    setError('')
    try {
      const {authorizationUrl}=await startSocial(provider)
      // Only follow web addresses. The server builds this URL, this is a second safeguard.
      const target=new URL(authorizationUrl)
      if (target.protocol!=='https:' && target.protocol!=='http:') throw new Error('protocol')
      window.location.assign(target.toString())
    } catch(failure) {
      setSocial(undefined)
      setError(errorText(failure,'Belum bisa membuka penyedia. Coba lagi.'))
    }
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if (busy) return
    const data=new FormData(e.currentTarget)
    const field=(name:string)=>String(data.get(name)??'')
    const email=field('email').trim().toLowerCase()
    const password=field('password')
    const confirmPassword=field('confirmPassword')
    const displayName=field('displayName').trim()
    const found:Partial<Record<Fields,string>>={}
    if (signup && !checkName(displayName)) found.displayName='Gunakan nama panggilan 1–100 karakter.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) found.email='Periksa alamat emailmu.'
    const length=Array.from(password).length
    if (length<15 || length>128) found.password='Gunakan kata sandi sepanjang 15–128 karakter.'
    if (signup && !found.password && password!==confirmPassword) found.confirmPassword='Kedua kata sandi harus sama.'
    setProblems(found)
    setError('')
    const first=(['displayName','email','password','confirmPassword'] as const).find(name=>found[name])
    if (first) return void form.current?.querySelector<HTMLElement>('[name='+first+']')?.focus()
    setBusy(true)
    try {
      if (signup) {
        const {verificationKey}=await register({email,password,confirmPassword,displayName})
        sessionStorage.setItem('rk-registration',JSON.stringify({email,verificationKey,issued:Date.now()}))
        router.replace('/verifikasi')
      } else {
        await authenticate({email,password})
        router.replace(signedInPath('/saya'))
      }
    } catch(failure) {
      setBusy(false)
      setError(errorText(failure,signup?'Periksa kembali nama, email dan kata sandi.':
        'Belum bisa masuk. Periksa email dan kata sandi, lalu pastikan email sudah diverifikasi.'))
    }
  }
  return <AuthLayout title={signup?'Buat akun':'Selamat datang kembali'} step={signup?1:undefined}
    description={signup?'Gunakan email yang bisa kamu buka untuk menerima kode verifikasi.':'Masuk untuk kembali ke ruangmu.'}>
    {notice && <Toast>{notice}</Toast>}
    <form ref={form} onSubmit={submit} noValidate aria-busy={busy} method="post">
      {signup && <Input label="Nama panggilan" name="displayName" autoComplete="nickname" placeholder="Panggil aku…"
        maxLength={200} required error={problems.displayName}/>}
      <Input label="Email" type="email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none"
        spellCheck={false} maxLength={254} placeholder="nama@contoh.id" required error={problems.email}/>
      <PasswordInput label="Kata sandi" name="password" autoComplete={signup?'new-password':'current-password'} required
        error={problems.password} hint={signup?'15–128 karakter. Kamu bisa memakai beberapa kata dengan spasi.':undefined}/>
      {!signup && <Link className="forgot" href="/lupa-sandi">Lupa kata sandi?</Link>}
      {signup && <PasswordInput label="Konfirmasi kata sandi" name="confirmPassword" autoComplete="new-password" required
        error={problems.confirmPassword}/>}
      {error && <ErrorState>{error}</ErrorState>}
      <Button type="submit" busy={busy}>{signup?'Daftar':'Masuk'} <ArrowRight/></Button>
    </form>
    <Divider>atau</Divider>
    <div className="rk-socials">
      {(['google','apple'] as const).map(provider=><SocialButton key={provider} provider={provider} busy={social===provider}
        disabled={busy || !!social} aria-label={(signup?'Daftar dengan ':'Lanjutkan dengan ')+(provider==='google'?'Google':'Apple')}
        onClick={()=>void continueWith(provider)}>{provider==='google'?'Google':'Apple'}</SocialButton>)}
    </div>
    <p className="alternative">{signup?'Sudah punya akun?':'Belum punya akun?'} <Link href={signup?'/masuk':'/daftar'}>{signup?'Masuk':'Daftar'}</Link></p>
    {!signup && <Link className="resume" href="/verifikasi">Lanjutkan verifikasi email</Link>}
    {!signup && <p className="alternative">Akun anak? <Link href="/masuk/anak">Masuk dengan username dan PIN</Link></p>}
  </AuthLayout>
}
