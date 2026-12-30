'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { AuthLayout, Button, ErrorState, Loading, MailCheck, OtpInput, Toast } from '@rk/ui'
import { authenticate, errorText, resend, type Schema } from '../session'

type Pending=Schema['PostAuthResendDto'] & {issued:number}

export default function Verify() {
  const router=useRouter()
  const [pending,setPending]=useState<Pending|null>()
  const [now,setNow]=useState(0)
  const [code,setCode]=useState('')
  const [busy,setBusy]=useState<'verify'|'resend'>()
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  useEffect(()=>{
    try {setPending(JSON.parse(sessionStorage.getItem('rk-registration')??'null'))}
    catch {setPending(null)}
    setNow(Date.now())
    const timer=setInterval(()=>setNow(Date.now()),1000)
    return ()=>clearInterval(timer)
  },[])
  if (pending===undefined) return <Loading/>
  if (!pending) return <AuthLayout title="Belum ada pendaftaran" description="Buka tab tempat kamu mendaftar. Jika tab itu sudah ditutup, daftar kembali untuk meminta kode baru.">
    <Link className="rk-btn rk-primary resume" href="/daftar">Kembali ke pendaftaran</Link>
    <Link className="resume" href="/masuk">Masuk</Link>
  </AuthLayout>
  const {email,verificationKey,issued}=pending
  const age=Math.max(0,Math.floor((now-issued)/1000))
  const remaining=Math.max(0,600-age)
  const clock=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
  async function submit(e:FormEvent) {
    e.preventDefault()
    if (busy || !remaining || code.length!==6) return
    setBusy('verify')
    setError('')
    setMessage('')
    try {
      await authenticate({email,verificationKey,code})
      router.replace('/mulai')
    } catch(error) {
      setBusy(undefined)
      setError(errorText(error,'Kode tidak cocok atau sudah tidak berlaku. Periksa kode terbaru atau minta kode baru.'))
    }
  }
  async function repeat() {
    if (busy || age<60) return
    setBusy('resend')
    setMessage('')
    setError('')
    try {
      await resend({email,verificationKey})
      const updated={email,verificationKey,issued:Date.now()}
      sessionStorage.setItem('rk-registration',JSON.stringify(updated))
      setPending(updated)
      setCode('')
      document.querySelector<HTMLInputElement>('.rk-otp input')?.focus()
      setMessage('Jika permintaan memenuhi batas pengiriman, kode baru akan tiba di emailmu.')
    } catch(error) { setError(errorText(error,'Permintaan belum berhasil. Coba lagi nanti.')) }
    finally { setBusy(undefined) }
  }
  return <AuthLayout title="Periksa emailmu" step={2}
    description={<>Jika pendaftaran dapat diproses, kode 6 digit dikirim ke <strong>{email}</strong>. Gunakan kode terbaru di tab ini.</>}>
    <form onSubmit={submit}>
      <OtpInput value={code} onChange={setCode}/>
      <small className="timer"><MailCheck/>{remaining?'Kode berlaku selama '+clock:'Waktu habis. Minta kode baru.'}</small>
      {error && <ErrorState>{error}</ErrorState>}
      {message && <Toast>{message}</Toast>}
      <Button type="submit" disabled={!!busy || code.length!==6 || !remaining} busy={busy==='verify'}>Verifikasi email</Button>
      <Button variant="quiet" onClick={repeat} disabled={!!busy || age<60} busy={busy==='resend'}>
        Kirim ulang kode{age<60?' ('+(60-age)+' dtk)':''}</Button>
    </form>
    <small className="help">Belum menerima kode? Periksa folder spam. Maksimal 5 pengiriman per jam.</small>
    <p className="alternative"><Link href="/daftar">Ganti email</Link> · <Link href="/masuk">Masuk</Link></p>
  </AuthLayout>
}
