'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { ArrowRight, AuthLayout, Button, DateInput, ErrorState, Input, Select } from '@rk/ui'
import { checkName } from '../credentials'
import { Protected } from '../protected'
import { ApiError, destination, errorText, logout, saveProfile, type Profile } from '../session'

const zones:Record<string,string>={'Asia/Jakarta':'WIB · Jakarta','Asia/Makassar':'WITA · Makassar','Asia/Jayapura':'WIT · Jayapura'}
const choices=['UTC',...Intl.supportedValuesOf('timeZone')].filter(zone=>!(zone in zones))

function Onboarding({profile}:{profile:Profile}) {
  const router=useRouter()
  const [zone,setZone]=useState(profile.zone)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(new Date())
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    const displayName=String(data.get('displayName')).trim()
    const bornOn=String(data.get('bornOn'))
    if (!checkName(displayName)) return setError('Gunakan nama panggilan 1–100 karakter.')
    if (!bornOn || bornOn>today) return setError('Periksa kembali tanggal lahirmu.')
    setBusy(true)
    setError('')
    try {
      const saved=await saveProfile({displayName,bornOn,zone,layout:data.get('layout') as Profile['layout'],hideName:data.has('hideName')})
      router.replace(saved.onboardingCompleted ? '/ruang' : destination(saved))
    } catch(error) {
      setBusy(false)
      if (error instanceof ApiError && error.status===401) router.replace('/masuk')
      else if (error instanceof ApiError && error.status===409) router.replace('/saya')
      else setError(errorText(error,'Periksa nama, tanggal lahir dan zona waktumu.'))
    }
  }
  return <AuthLayout step={3} title="Kenalan dulu, yuk" description="Sesuaikan ruang pribadi agar terasa seperti rumah.">
    <form onSubmit={submit}>
      <Input label="Nama panggilan" name="displayName" autoComplete="nickname" defaultValue={profile.displayName} required/>
      <DateInput label="Tanggal lahir" name="bornOn" max={today} autoComplete="bday" required/>
      <Select label="Tampilan" name="layout" defaultValue={profile.layout}>
        <option value="child">Anak</option><option value="teen">Remaja</option>
        <option value="adult">Dewasa</option><option value="senior">Lansia · teks lebih besar</option>
      </Select>
      <p className="rk-note">Tampilan hanya mengatur prioritas konten dan ukuran teks. Izin data tetap mengikuti akun.</p>
      <Select label="Zona waktu" value={zone} onChange={e=>setZone(e.target.value)}>
        {Object.entries(zones).map(([id,text])=><option key={id} value={id}>{text}</option>)}
        {choices.map(id=><option key={id}>{id}</option>)}
      </Select>
      <label className="privacy"><input type="checkbox" name="hideName" defaultChecked={profile.hideName}/>
        <span>Sembunyikan namaku di beranda<small>Cocok jika layar sering terlihat orang lain.</small></span></label>
      {error && <ErrorState>{error}</ErrorState>}
      <Button busy={busy} type="submit">Buka ruang pribadi <ArrowRight/></Button>
      <Button variant="quiet" disabled={busy} onClick={()=>logout().then(()=>router.replace('/masuk')).catch(()=>setError('Gagal keluar. Coba lagi.'))}>Keluar dan lanjutkan nanti</Button>
    </form>
  </AuthLayout>
}

export default function Start(){
  return <Protected>{profile=><Onboarding profile={profile}/>}</Protected>
}
