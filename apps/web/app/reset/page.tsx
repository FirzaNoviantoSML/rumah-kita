'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, AuthLayout, Button, ErrorState, Loading, PasswordInput } from '@rk/ui'
import { ApiError, errorText, resetPassword, setNotice } from '../session'

export default function Reset() {
  const router=useRouter()
  const form=useRef<HTMLFormElement>(null)
  // undefined while reading the address, null when the link has no usable token.
  const [token,setToken]=useState<string|null>()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [dead,setDead]=useState(false)
  const [problems,setProblems]=useState<{password?:string,confirmPassword?:string}>({})
  useEffect(()=>{
    // The token travels in the URL fragment, so it never reaches server logs. Keep it in memory only.
    const found=/^#token=([a-f0-9]{64})$/.exec(window.location.hash)?.[1] ?? null
    setToken(found)
    if (window.location.hash) window.history.replaceState(null,'',window.location.pathname)
  },[])
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || !token) return
    const data=new FormData(e.currentTarget)
    const password=String(data.get('password')??'')
    const confirmPassword=String(data.get('confirmPassword')??'')
    const length=Array.from(password).length
    const found:typeof problems={}
    if (length<15 || length>128) found.password='Gunakan kata sandi sepanjang 15–128 karakter.'
    else if (password!==confirmPassword) found.confirmPassword='Kedua kata sandi harus sama.'
    setProblems(found)
    setError('')
    const first=found.password ? 'password' : found.confirmPassword ? 'confirmPassword' : undefined
    if (first) return void form.current?.querySelector<HTMLElement>('[name='+first+']')?.focus()
    setBusy(true)
    try {
      await resetPassword({token,password,confirmPassword})
      setNotice('Kata sandi sudah diganti. Masuk dengan kata sandi baru. Semua perangkat perlu masuk lagi.')
      router.replace('/masuk')
    } catch(failure) {
      setBusy(false)
      if (failure instanceof ApiError && failure.code==='INVALID_TOKEN') setDead(true)
      else setError(errorText(failure,'Kata sandi belum bisa diganti. Coba lagi.'))
    }
  }
  if (token===undefined) return <AuthLayout title="Memeriksa tautan…"><Loading>Memeriksa tautan…</Loading></AuthLayout>
  if (!token || dead) return <AuthLayout title="Tautan tidak berlaku" description={dead
    ? 'Tautan ini sudah dipakai, kedaluwarsa atau sudah digantikan tautan yang lebih baru.'
    : 'Tautan ini tidak lengkap. Salin seluruh alamat dari email, atau minta tautan baru.'}>
    <Link className="rk-btn rk-primary resume" href="/lupa-sandi">Minta tautan baru <ArrowRight/></Link>
    <Link className="resume" href="/masuk">Kembali ke masuk</Link>
  </AuthLayout>
  return <AuthLayout title="Pilih kata sandi baru" description="Setelah diganti, semua perangkat keluar dan perlu masuk lagi. Profil dan ruangmu tidak berubah.">
    <form ref={form} onSubmit={submit} noValidate aria-busy={busy} method="post">
      <PasswordInput label="Kata sandi baru" name="password" autoComplete="new-password" required error={problems.password}
        hint="15–128 karakter. Kamu bisa memakai beberapa kata dengan spasi."/>
      <PasswordInput label="Konfirmasi kata sandi baru" name="confirmPassword" autoComplete="new-password" required error={problems.confirmPassword}/>
      {error && <ErrorState>{error}</ErrorState>}
      <Button type="submit" busy={busy}>Ganti kata sandi <ArrowRight/></Button>
    </form>
  </AuthLayout>
}
