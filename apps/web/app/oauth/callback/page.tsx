'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, AuthLayout, ErrorState, Loading } from '@rk/ui'
import { ApiError, destination, errorText, finishLink, finishSocial, signedInPath, loadProfile, setNotice, type Provider } from '../../session'

type View={kind:'working'}|{kind:'cancelled',back:string}|{kind:'failed',message:string,back:string,linkRequired?:boolean}
const attempted=new Set<string>()

export default function Callback() {
  const router=useRouter()
  const [view,setView]=useState<View>({kind:'working'})
  useEffect(()=>{
    const query=new URLSearchParams(window.location.search)
    const code=query.get('code') ?? ''
    const state=query.get('state') ?? ''
    const failure=query.get('error')
    // Remove the one-time code from the address bar and history right away.
    window.history.replaceState(null,'',window.location.pathname)
    const purpose=/^([lkr])([ga])\./.exec(state)
    const provider:Provider|undefined=purpose?.[2]==='g' ? 'google' : purpose?.[2]==='a' ? 'apple' : undefined
    const back=purpose && purpose[1]!=='l' ? '/akun' : '/masuk'
    if (failure) return setView(failure==='access_denied' ? {kind:'cancelled',back} : {kind:'failed',back,message:'Masuk dengan penyedia tidak berhasil. Coba lagi.'})
    if (!provider || !code || attempted.has(state)) return setView({kind:'failed',back,message:'Tautan kembali dari penyedia tidak lengkap. Mulai lagi dari awal.'})
    attempted.add(state)
    void (async ()=>{
      try {
        if (purpose?.[1]==='l') {
          await finishSocial({provider,code,state})
          const profile=await loadProfile()
          router.replace(signedInPath(destination(profile)))
        } else {
          const result=await finishLink({provider,code,state})
          setNotice(result.purpose==='link' ? (provider==='google'?'Google':'Apple')+' berhasil dihubungkan.' : 'Verifikasi berhasil. Lanjutkan tindakanmu dalam 5 menit.')
          const key='rk-return-'+state
          const back=sessionStorage.getItem(key)??''
          sessionStorage.removeItem(key)
          router.replace(result.purpose==='reauth' && (back==='/diary'||/^\/keluarga\/[a-f0-9-]{36}\/(pengaturan|peran|anggota(\/[a-f0-9-]{36})?)$/.test(back))?back:'/akun')
        }
      } catch(error) {
        setView({kind:'failed',back,message:errorText(error,'Masuk dengan penyedia tidak berhasil. Coba lagi.'),
          linkRequired:error instanceof ApiError && error.code==='OAUTH_LINK_REQUIRED'})
      }
    })()
  },[router])
  if (view.kind==='working') return <AuthLayout title="Menyelesaikan…" description="Sebentar, kami memeriksa jawaban dari penyedia."><Loading>Menyelesaikan masuk…</Loading></AuthLayout>
  if (view.kind==='cancelled') return <AuthLayout title="Dibatalkan" description="Kamu membatalkan di halaman penyedia. Tidak ada akun atau sesi yang dibuat.">
    <Link className="rk-btn rk-primary resume" href={view.back}>Kembali <ArrowRight/></Link>
  </AuthLayout>
  return <AuthLayout title={view.linkRequired ? 'Email sudah punya akun' : 'Belum berhasil'}>
    <ErrorState>{view.message}</ErrorState>
    <Link className="rk-btn rk-primary resume" href={view.back}>{view.back==='/akun' ? 'Kembali ke pengaturan' : 'Kembali ke masuk'} <ArrowRight/></Link>
  </AuthLayout>
}
