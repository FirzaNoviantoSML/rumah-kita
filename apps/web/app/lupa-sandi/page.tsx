'use client'

import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, AuthLayout, Button, ErrorState, Input, MailCheck, Notice } from '@rk/ui'
import { errorText, recover } from '../session'

export default function Forgot() {
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [problem,setProblem]=useState('')
  const [sentTo,setSentTo]=useState('')
  const input=useRef<HTMLInputElement>(null)
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const email=String(new FormData(e.currentTarget).get('email')??'').trim().toLowerCase()
    setError('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setProblem('Periksa alamat emailmu.')
      return void input.current?.focus()
    }
    setProblem('')
    setBusy(true)
    try {
      await recover(email)
      setSentTo(email)
    } catch(failure) {
      setError(errorText(failure,'Permintaan belum berhasil. Coba lagi nanti.'))
    } finally { setBusy(false) }
  }
  if (sentTo) return <AuthLayout title="Periksa emailmu" description="Kami tidak mengatakan apakah alamat ini terdaftar, supaya tidak ada yang bisa menebak akun orang lain.">
    <div className="rk-stack">
      <Notice><MailCheck aria-hidden="true"/> Jika <strong>{sentTo}</strong> terdaftar, tautan untuk memilih kata sandi baru sudah dikirim. Tautan berlaku 30 menit dan hanya bisa dipakai sekali.</Notice>
      <p className="rk-note">Belum tiba? Periksa folder spam. Kamu bisa meminta tautan baru setelah satu menit. Maksimal 5 kali per jam.</p>
      <Button variant="soft" onClick={()=>setSentTo('')}>Pakai alamat lain</Button>
    </div>
    <Link className="resume" href="/masuk"><ArrowLeft aria-hidden="true"/> Kembali ke masuk</Link>
  </AuthLayout>
  return <AuthLayout title="Lupa kata sandi?" description="Masukkan email akunmu. Kami kirim tautan untuk memilih kata sandi baru.">
    <form onSubmit={submit} noValidate aria-busy={busy} method="post">
      <Input ref={input} label="Email" type="email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none"
        spellCheck={false} maxLength={254} placeholder="nama@contoh.id" required error={problem}/>
      {error && <ErrorState>{error}</ErrorState>}
      <Button type="submit" busy={busy}>Kirim tautan <ArrowRight/></Button>
    </form>
    <Link className="resume" href="/masuk"><ArrowLeft aria-hidden="true"/> Kembali ke masuk</Link>
  </AuthLayout>
}
