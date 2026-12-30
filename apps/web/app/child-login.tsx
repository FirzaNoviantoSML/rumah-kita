'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, AuthLayout, Button, ErrorState, Input, PasswordInput } from '@rk/ui'
import { destination, errorText, loadProfile, loginChild, resumeSession, ApiError } from './session'

const NAME=/^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/
export function ChildLogin() {
  const router=useRouter()
  const form=useRef<HTMLFormElement>(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [problems,setProblems]=useState<{username?:string,pin?:string}>({})
  useEffect(()=>{
    let active=true
    void resumeSession().then(profile=>{ if (active && profile) router.replace(destination(profile)) })
    return ()=>{active=false}
  },[router])
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const data=new FormData(e.currentTarget)
    const username=String(data.get('username')??'').trim()
    const pin=String(data.get('pin')??'')
    const found:{username?:string,pin?:string}={}
    if (!NAME.test(username)) found.username='Periksa username-mu. Isinya 3–30 huruf, angka, titik, garis bawah atau strip.'
    if (!/^[0-9]{6,12}$/.test(pin)) found.pin='PIN terdiri dari 6–12 angka.'
    setProblems(found); setError('')
    const first=(['username','pin'] as const).find(k=>found[k])
    if (first) return void form.current?.querySelector<HTMLElement>('[name='+first+']')?.focus()
    setBusy(true)
    try {
      await loginChild({username,pin})
      router.replace(destination(await loadProfile()))
    } catch(failure) {
      setBusy(false)
      // Jawaban sama untuk username salah, PIN salah, akun terkunci atau belum ada wali. Tidak membocorkan mana yang terjadi.
      setError(failure instanceof ApiError && failure.status===429 ? errorText(failure,'Terlalu banyak percobaan. Coba lagi nanti.')
        : 'Username atau PIN belum cocok, atau akun sedang dikunci sementara. Coba lagi nanti atau minta bantuan walimu.')
      form.current?.querySelector<HTMLElement>('[name=pin]')?.focus()
    }
  }
  return <AuthLayout title="Masuk sebagai anak" description="Masukkan username dan PIN dari walimu.">
    <form ref={form} onSubmit={submit} noValidate aria-busy={busy} method="post">
      <Input label="Username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={30} required error={problems.username}/>
      <PasswordInput label="PIN" name="pin" inputMode="numeric" autoComplete="current-password" maxLength={12} required error={problems.pin}/>
      {error && <ErrorState>{error}</ErrorState>}
      <Button type="submit" busy={busy}>Masuk <ArrowRight/></Button>
    </form>
    <p>Lupa PIN? Minta walimu mengatur ulang PIN. Setelah usia 18 tahun, pemulihan akun belum tersedia.</p>
    <p className="alternative">Punya akun email? <Link href="/masuk">Masuk dengan email</Link></p>
  </AuthLayout>
}
