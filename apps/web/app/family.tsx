'use client'

import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { Badge, Button, DataRow, Emblem, Notice, Panel } from '@rk/ui'
import { Protected } from './protected'
import { AppShell, kindLabel } from './shell'
import { FamilyForm } from './family-form'
import { ChildDetail, ChildList } from './children'
import { api, dateText, useResource, useAction, type Ask, type Family } from './family-tools'
import type { Profile, Schema } from './session'

const roles={member:'Member',admin:'Admin',owner:'Owner'}
const rights={draft:'Draf sendiri',members:'Lihat anggota',edit:'Ubah keluarga',invite:'Kelola QR',review:'Tinjau permintaan',
  remove:'Keluarkan anggota biasa',audit:'Lihat riwayat',roles:'Atur Admin',transfer:'Alihkan kepemilikan',archive:'Arsipkan keluarga',leave:'Keluar'}
const names={anggota:'Anggota',anak:'Anak',undangan:'Undangan',peran:'Peran',pengaturan:'Pengaturan'}
const actions:Record<string,string>={create:'Keluarga dibuat',edit:'Identitas diperbarui',role:'Peran diubah',issue:'QR diterbitkan',revoke:'QR dicabut',
  approved:'Permintaan disetujui',rejected:'Permintaan ditolak',archive:'Keluarga diarsipkan',restore:'Keluarga dipulihkan',
  leave:'Anggota keluar',remove:'Anggota dikeluarkan','transfer.pending':'Transfer diajukan','transfer.accepted':'Transfer diterima',
  'transfer.rejected':'Transfer ditolak','transfer.cancelled':'Transfer dibatalkan'}
type Context={family:Family,ask:Ask,zone:string}
type Person=Schema['FamilyMember']
type Entry=Schema['AuditPage']['items'][number]

function Audit({family,zone}:Context) {
  const {data,placeholder}=useResource<Entry[]>('spaces/'+family.id+'/audit',true,12000)
  return <Panel title="Riwayat pengelolaan">
    {!data?placeholder:!data.length?<p>Belum ada tindakan.</p>:<ul className="rk-list">{data.map(a=>
      <DataRow key={a.id} title={actions[a.action]??'Perubahan keluarga'} meta={dateText(a.createdAt,zone)}/>)}</ul>}
  </Panel>
}

function People({family,ask,detail,manage}:{detail?:string,manage:boolean}&Context) {
  const path='spaces/'+family.id+'/members'
  const {data,placeholder}=useResource<Person[]|Person>(detail?path+'/'+detail:path,!detail)
  if(!data) return placeholder
  const list=Array.isArray(data)?data:[data]
  const mine=family.membership
  return <Panel title={detail?'Detail anggota':manage?'Atur peran':'Anggota aktif'}
    description={manage?'Peran berlaku di keluarga ini saja. Data pribadi tetap milik masing-masing.':undefined}>
    {!list.length?<p>Belum ada anggota.</p>:<ul className="rk-list">{list.map(m=>{
      const self=m.id===mine.id
      const role='role' in m?m.role:undefined
      const owner=mine.role==='owner'
      const canRemove=!self && role && role!=='owner' && (owner || (mine.role==='admin' && role==='member'))
      const url=path+'/'+m.id
      const canTransfer=owner && 'eligible' in m && m.eligible && !family.transfer
      return <DataRow key={m.id} title={m.displayName} badge={self?<Badge>Kamu</Badge>:undefined}
        meta={role?roles[role]:self?roles[mine.role]:undefined} actions={<>
          {!detail && <Link className="rk-btn rk-soft" href={'/keluarga/'+family.id+'/anggota/'+m.id}>Lihat detail</Link>}
          {(manage||detail) && !self && owner && role && role!=='owner' &&
            <Button variant="soft" onClick={()=>ask(role==='admin'?'Cabut peran Admin?':'Tunjuk Admin?',
              m.displayName+(role==='admin'?' kembali menjadi Member.':' dapat meninjau permintaan, mengelola QR dan mengeluarkan anggota biasa.'),
              ()=>api(url+'/role',{role:role==='admin'?'member':'admin'}))}>{role==='admin'?'Cabut Admin':'Jadikan Admin'}</Button>}
          {(manage||detail) && canTransfer &&
            <Button onClick={()=>ask('Alihkan kepemilikan?',m.displayName+' punya 24 jam untuk menerima. Setelah disetujui, kamu menjadi Member. Data pribadi dan Drive tidak berpindah.',
              ()=>api('spaces/'+family.id+'/ownership',{successorId:m.id},'POST'),'Permintaan transfer dikirim.')}>Alihkan Owner</Button>}
          {detail && canRemove && <Button variant="soft" onClick={()=>ask('Keluarkan anggota?',
            m.displayName+' akan kehilangan akses ke keluarga dan draf di sini. Untuk kembali, perlu persetujuan baru.',async()=>{
              await api(url,undefined,'DELETE')
              location.replace('/keluarga/'+family.id+'/anggota')
            })}>Keluarkan anggota</Button>}
        </>}/>
    })}</ul>}
    {manage && <Notice>Hanya anggota aktif dengan akun mandiri berusia minimal 18 tahun yang bisa menerima kepemilikan.</Notice>}
  </Panel>
}

function Invitations({family,ask,zone}:Context) {
  const path='spaces/'+family.id
  const invite=family.invitation
  const {data,placeholder}=useResource<Schema['JoinRequest'][]>(path+'/join-requests',true)
  const [copied,setCopied]=useState('')
  const warning='Semua permintaan yang masih menunggu dari QR ini akan dibatalkan. QR lama tidak dapat digunakan lagi.'
  return <>
    <Panel title="QR keluarga" description="Berlaku 24 jam untuk beberapa orang. Setiap permintaan tetap perlu persetujuan.">
      {invite?<div className="rk-invite">
        {/* Version 4 plus the quiet zone is 41 modules. Use five whole pixels per module. */}
        <QRCodeSVG value={invite.token} minVersion={4} size={205} marginSize={4} title="Kode QR undangan keluarga" role="img" aria-label="Kode QR undangan keluarga"/>
        <div><strong>Berlaku hingga</strong><p>{dateText(invite.expiresAt,zone)}</p>
          <details><summary>Lihat kode undangan</summary><code>{invite.token}</code></details>
          <Button variant="soft" onClick={async()=>{
            try {await navigator.clipboard.writeText(invite.token);setCopied('Kode disalin.')} catch {setCopied('Buka kode undangan, lalu salin secara manual.')}
          }}>Salin kode</Button> <span role="status">{copied}</span>
        </div>
      </div>:<p>Belum ada QR aktif.</p>}
      <div className="rk-actions">
        <Button onClick={()=>ask(invite?'Ganti QR?':'Buat QR?',invite?warning:'Bagikan hanya kepada orang yang kamu undang. Jika ada QR lain, QR dan permintaan tertundanya akan dibatalkan.',
          ()=>api(path+'/invites',undefined,'POST'),'QR baru siap dibagikan.')}>{invite?'Ganti QR':'Buat QR'}</Button>
        {invite && <Button variant="soft" onClick={()=>ask('Cabut QR?',warning,()=>api(path+'/invites/'+invite.id,undefined,'DELETE'),'QR dicabut.')}>Cabut QR</Button>}
      </div>
    </Panel>
    <Panel title="Permintaan bergabung">
      {!data?placeholder:!data.length?<p>Belum ada yang menunggu persetujuan.</p>:<ul className="rk-list">{data.map(j=>
        <DataRow key={j.id} title={j.displayName} actions={<>{(['approved','rejected'] as const).map(decision=>{
          const label=decision==='approved'?'Setujui':'Tolak'
          return <Button key={decision} variant={decision==='approved'?'primary':'soft'} onClick={()=>ask(label+' permintaan?',
            j.displayName+(decision==='approved'?' akan bergabung sebagai Member.':' tetap dapat mengajukan kembali dengan QR sah.'),
            ()=>api(path+'/join-requests/'+j.id+'/decision',{decision}))}>{label}</Button>
        })}</>}/>)}</ul>}
    </Panel>
  </>
}

function Transfer({family,zone,ask}:Context) {
  const transfer=family.transfer
  if(!transfer) return null
  const receiver=transfer.successorId===family.membership.id
  const decide=(decision:Schema['TransferDecision']['decision'])=>()=>api('spaces/'+family.id+'/ownership/'+transfer.id,{decision})
  return <Panel title={receiver?'Kamu diminta menjadi Owner':'Menunggu persetujuan calon Owner'}
    description={'Berlaku hingga '+dateText(transfer.expiresAt,zone)+'. Owner saat ini tetap bertanggung jawab sampai disetujui.'}>
    <div className="rk-actions">{receiver?<><Button onClick={()=>ask('Terima kepemilikan?',
      'Kamu menjadi Owner dan Owner lama menjadi Member. Data pribadi tidak berpindah.',decide('accepted'))}>Terima kepemilikan</Button>
      <Button variant="soft" onClick={()=>ask('Tolak transfer?','Kepemilikan tetap seperti sekarang.',decide('rejected'))}>Tolak transfer</Button></>:
      <Button variant="soft" onClick={()=>ask('Batalkan transfer?','Penerima tidak dapat menyetujui permintaan ini lagi.',decide('cancelled'))}>Batalkan transfer</Button>}</div>
  </Panel>
}

function Content({family,profile,section,detail,refresh}:{family:Family,profile:Profile,section:string,detail?:string,refresh:()=>void}) {
  const {ask,busy,feedback}=useAction(refresh)
  const router=useRouter()
  const {role,permissions}=family.membership
  const manager=permissions.includes('edit')
  const path='spaces/'+family.id
  const root='/keluarga/'+family.id
  const context={family,zone:profile.zone,ask}
  async function exit(archive:boolean) {
    if(archive) await api(path,undefined,'DELETE')
    else await api(path+'/leave',undefined,'POST')
    window.dispatchEvent(new CustomEvent('rk-left'))
    router.replace('/saya')
  }
  return <>
    <header className={section?'rk-pagehead':'rk-hero'}>
      <div className="rk-family-label"><Emblem name={family.emblem}/>{kindLabel[family.kind]} · {roles[role]}</div>
      <h1>{section?(detail?(section==='anak'?'Kelola profil anak':'Profil anggota'):names[section as keyof typeof names]):family.label}</h1>
      <p>{section?family.label:'Satu ruang untuk saling terhubung.'}</p>
    </header>
    <nav aria-label="Keluarga" className="rk-family-nav">
      <Link href={root} aria-current={!section?'page':undefined}>Ringkasan</Link>
      {Object.entries(names).map(([k,label])=>(k!=='undangan'||manager) && (k!=='peran'||role==='owner') && (k!=='anak'||profile.accountKind!=='managed') &&
        <Link key={k} href={root+'/'+k} aria-current={section===k && !detail?'page':undefined}>{label}</Link>)}
    </nav>
    {feedback}
    <Transfer {...context}/>
    {!section && <><Panel title="Peranmu" description={'Sebagai '+roles[role]+', kamu memiliki izin berikut di '+family.label+'.'}>
      <div className="rk-actions">{permissions.map(k=><Badge key={k}>{rights[k]}</Badge>)}</div>
    </Panel><div className="rk-grid"><Panel title="Anggota"><p>Lihat siapa saja yang sudah bergabung.</p>
      <Link className="rk-btn rk-primary" href={root+'/anggota'}>Lihat anggota</Link></Panel>
      <Panel title={manager?'Ajak keluarga':'Ruangmu'}>{manager?<><p>Buat QR atau tinjau permintaan untuk bergabung.</p>
        <Link className="rk-btn rk-soft" href={root+'/undangan'}>Kelola undangan</Link></>:<Link className="rk-btn rk-soft" href="/ruang">Pilih ruang lain</Link>}</Panel></div></>}
    {section==='anggota' && <People {...context} manage={false} detail={detail}/>}
    {section==='anak' && (detail?<ChildDetail family={family} id={detail} ask={ask} busy={busy}/>:<ChildList family={family} ask={ask} busy={busy}/>)}
    {section==='peran' && (role==='owner'?<People {...context} manage/>:<Notice>Hanya Owner yang bisa mengatur peran.</Notice>)}
    {section==='undangan' && (manager?<Invitations {...context}/>:<Notice>Undangan hanya untuk Owner dan Admin.</Notice>)}
    {section==='pengaturan' && <>
      {manager && <FamilyForm family={family} profile={profile} ask={ask} busy={busy}/>}
      <Panel title={role==='owner'?'Arsip keluarga':'Keanggotaanmu'}>
        {role==='owner'?<>
          <p>Untuk keluar, alihkan kepemilikan lewat Peran. Kamu juga bisa mengarsipkan keluarga dan memulihkannya di Semua ruang.</p>
          <Button variant="soft" onClick={()=>ask('Arsipkan keluarga?',
            'Semua anggota kehilangan akses. Aktivitas berhenti. QR, permintaan tertunda dan transfer dibatalkan. Data tetap tersimpan dan Owner dapat memulihkan keluarga.',()=>exit(true))}>Arsipkan keluarga</Button></>:
          <Button variant="soft" onClick={()=>ask('Keluar dari keluarga?',
            'Akses keluarga dan draf di sini berakhir. Profil dan data pribadi tetap ada. Untuk kembali, kamu perlu persetujuan baru dan izin lama tidak dipulihkan.',()=>exit(false))}>Keluar dari keluarga</Button>}
      </Panel>
      {manager && <Audit {...context}/>}
    </>}
  </>
}

function View({profile,path}:{profile:Profile,path:string}) {
  const id=profile.activeSpace!.id
  const [,,,section='',detail]=path.split('/')
  const {data,placeholder,refresh}=useResource<Family>('spaces/'+id)
  return <AppShell profile={profile} section={section?'family':'home'}>{data?
    <Content key={data.membership.id+data.membership.role} family={data} profile={profile} section={section} detail={detail} refresh={refresh}/>:placeholder}</AppShell>
}
export default function FamilyPage() {
  const path=usePathname()
  return <Protected key={path}>{profile=><View key={profile.activeSpace!.id} profile={profile} path={path}/>}</Protected>
}
