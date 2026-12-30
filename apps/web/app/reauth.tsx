'use client'

import { useRef, useState, type FormEvent } from 'react'
import { Button, Notice, PasswordInput, SocialButton } from '@rk/ui'
import { errorText, reauthenticate, type Provider } from './session'
const providerName={google:'Google',apple:'Apple'}

export function ReauthForm({hasPassword,providers,onProvider,onDone}:{hasPassword:boolean,providers:Provider[],onProvider:(p:Provider)=>void,onDone:()=>void}) {
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const input=useRef<HTMLInputElement>(null)
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const password=String(new FormData(e.currentTarget).get('password')??'')
    if (Array.from(password).length<15) { setError('Masukkan kata sandimu (minimal 15 karakter).'); return void input.current?.focus() }
    setBusy(true)
    setError('')
    try {
      await reauthenticate(password)
      onDone()
    } catch(failure) {
      setBusy(false)
      setError(errorText(failure,'Verifikasi belum berhasil.'))
      input.current?.focus()
    }
  }
  return <div className="rk-stack">
    <p>Demi keamanan, buktikan bahwa ini kamu. Verifikasi berlaku 5 menit untuk perangkat ini.</p>
    {hasPassword && <form onSubmit={submit} noValidate aria-busy={busy} method="post">
      <PasswordInput ref={input} label="Kata sandi" name="password" autoComplete="current-password" required error={error || undefined}/>
      <Button type="submit" busy={busy}>Verifikasi</Button>
    </form>}
    {providers.length>0 && <div className="rk-socials">{providers.map(provider=>
      <SocialButton key={provider} provider={provider} aria-label={'Verifikasi dengan '+providerName[provider]}
        onClick={()=>onProvider(provider)}>{providerName[provider]}</SocialButton>)}</div>}
    {!hasPassword && <Notice>Akun ini tidak memakai kata sandi. Verifikasi lewat penyedia masuk yang sudah terhubung.</Notice>}
  </div>
}

