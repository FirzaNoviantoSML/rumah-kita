'use client'

import Link from 'next/link'
import { AuthLayout, BookOpen, Button, ErrorState, House, Loading, QrCode, Users } from '@rk/ui'
import { Protected } from '../protected'
import { kindLabel, roomPath, useSpaces } from '../shell'
import { api, useAction, useResource } from '../family-tools'
import type { Schema } from '../session'

function Picker({current}:{current:string}) {
  const {items,failed,reload}=useSpaces()
  const archived=useResource<Schema['Space'][]>('me/archived-spaces',true)
  const {ask,feedback}=useAction(()=>{archived.refresh();reload()})
  return <AuthLayout title="Mulai dari mana?" description="Kamu bisa berpindah ruang kapan saja.">
    {feedback}
    {failed?<ErrorState retry={reload}>{failed}</ErrorState>:!items?<Loading>Memuat ruang…</Loading>:
      <ul className="rk-choices">
        {items.map(s=><li key={s.id}><Link href={roomPath(s)} className="rk-choice" onClick={e=>{
          if(current!==s.id){e.preventDefault();window.dispatchEvent(new CustomEvent('rk-switch',{detail:{id:s.id}}))}
        }}><span>{s.kind==='personal'?<BookOpen aria-hidden="true"/>:<Users aria-hidden="true"/>}</span>
          <div><strong>{s.kind==='personal'?'Gunakan ruang pribadi':s.label}</strong><small>{kindLabel[s.kind]}{s.id===current?' · Aktif':''}</small></div></Link></li>)}
        <li><Link href="/keluarga/baru" className="rk-choice"><span><House aria-hidden="true"/></span>
          <div><strong>Buat keluarga</strong><small>Keluarga inti atau besar</small></div></Link></li>
        <li><Link href="/gabung" className="rk-choice"><span><QrCode aria-hidden="true"/></span>
          <div><strong>Pindai QR keluarga</strong><small>Bergabung dengan undangan</small></div></Link></li>
      </ul>}
    <Link className="help" href="/gabung/status">Status permintaan bergabung</Link>
    {!archived.data?archived.placeholder:archived.data.length>0 && <><h2>Arsip keluarga</h2>
      {archived.data.map(s=><Button variant="soft" key={s.id} onClick={()=>ask('Pulihkan keluarga?',s.label+' akan aktif kembali untuk anggota sebelumnya. QR lama tetap dicabut.',
        ()=>api('spaces/'+s.id+'/restore',undefined,'POST'),'Keluarga dipulihkan.')}>Pulihkan {s.label}</Button>)}</>}
  </AuthLayout>
}
export default function Choose() {
  return <Protected also={['/ruang']}>{profile=><Picker current={profile.activeSpace!.id}/>}</Protected>
}
