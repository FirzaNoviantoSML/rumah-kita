'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, type FormEvent } from 'react'
import { Button, ErrorState, Notice, PasswordInput, Panel, Toast } from '@rk/ui'
import { pinProblem } from './children'
import { ApiError, errorText, protectedRequest, type Profile } from './session'

export function ChildPin({profile}:{profile:Profile}) {
  const router=useRouter()
  const [problems,setProblems]=useState<{current?:string,next?:string}>({})
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [done,setDone]=useState(false)
  const form=useRef<HTMLFormElement>(null)
  const required=profile.pinChangeRequired===true
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const data=new FormData(e.currentTarget)
    const currentPin=String(data.get('current')??'')
    const newPin=String(data.get('next')??'')
    const again=String(data.get('again')??'')
    const found:{current?:string,next?:string}={}
    if (!/^[0-9]{6,12}$/.test(currentPin)) found.current='PIN saat ini terdiri dari 6–12 angka.'
    found.next=pinProblem(newPin,again) ?? (newPin===currentPin ? 'PIN baru harus berbeda dari PIN saat ini.' : undefined)
    setProblems(found); setError('')
    const first=(['current','next'] as const).find(k=>found[k])
    if (first) return void form.current?.querySelector<HTMLElement>('[name='+(first==='next'?'next':'current')+']')?.focus()
    setBusy(true)
    try {
      await protectedRequest<void>('me/pin',{currentPin,newPin},'PUT')
      form.current?.reset()
      setDone(true); setBusy(false)
      if (required) router.replace('/saya')
    } catch(failure) {
      setBusy(false)
      if (failure instanceof ApiError && failure.code==='PIN_INVALID') {
        setProblems({current:'PIN saat ini belum cocok.'})
        form.current?.querySelector<HTMLElement>('[name=current]')?.focus()
      } else setError(errorText(failure,'PIN belum bisa diganti. Coba lagi.'))
    }
  }
  return <>
    <header className="rk-pagehead"><h1>{required?'Buat PIN barumu':'Ganti PIN'}</h1>
      <p>{required?'Walimu mengatur PIN sementara. Ganti dengan PIN yang hanya kamu tahu.':'PIN dipakai untuk masuk di perangkat ini.'}</p></header>
    {done && !required && <Toast>PIN diganti. Perangkat lain perlu masuk lagi.</Toast>}
    <Panel title="PIN">
      <form ref={form} className="rk-stack" onSubmit={submit} noValidate aria-busy={busy} method="post">
        <PasswordInput label="PIN saat ini" name="current" inputMode="numeric" autoComplete="current-password" maxLength={12} error={problems.current}/>
        <PasswordInput label="PIN baru (6–12 angka)" name="next" inputMode="numeric" autoComplete="new-password" maxLength={12} error={problems.next}/>
        <PasswordInput label="Ulangi PIN baru" name="again" inputMode="numeric" autoComplete="new-password" maxLength={12}/>
        {error && <ErrorState>{error}</ErrorState>}
        <div className="rk-actions"><Button type="submit" busy={busy}>Simpan PIN</Button></div>
      </form>
    </Panel>
    <Notice>Jangan bagikan PIN. Walimu dapat mengatur ulang PIN bila kamu lupa. PIN dari wali sebaiknya segera kamu ganti, karena siapa pun yang tahu PIN dapat masuk sebagai kamu.</Notice>
    {!required && <Conversion/>}
  </>
}

function Conversion() {
  return <Panel title="Akun mandiri" description="Belum tersedia.">
    <p>Perpindahan ke akun mandiri ditahan sampai ada pembuktian identitas yang tidak bisa dipalsukan siapa pun, termasuk wali (D-44). Profil dan riwayatmu tidak berubah.</p>
    <p>Lupa PIN? Sebelum kamu berusia 18 tahun, minta walimu mengatur ulang PIN. Setelah 18 tahun, pemulihan akun belum tersedia (D-42), jadi jaga PIN-mu.</p>
  </Panel>
}
