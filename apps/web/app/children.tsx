'use client'

import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'
import { Badge, Button, DataRow, DateInput, Input, Notice, PasswordInput, Panel, Select } from '@rk/ui'
import { api, useResource, type Ask, type Family } from './family-tools'
import type { Schema } from './session'

type Child=Schema['ChildProfile']
type Person=Schema['FamilyMember']
type Layout=Child['layout']

const ageLabel:Record<Child['ageCategory'],string>={child:'0–12 tahun',teen:'13–17 tahun',adult:'18–59 tahun',elderly:'60 tahun ke atas',unknown:'Tanggal lahir belum diisi'}
const stateLabel:Record<Child['accountState'],string>={profileOnly:'Tanpa login',managed:'Akun kelolaan',independent:'Akun mandiri'}
const layoutLabel:Record<Layout,string>={child:'Tampilan anak',teen:'Tampilan remaja',adult:'Tampilan umum',senior:'Tampilan besar (lansia)'}
const permissionLabel:Record<Child['permissions'][number],string>={
  view:'Melihat profil anak ini',editName:'Mengubah nama dan tampilan',guardians:'Memverifikasi atau mengakhiri status wali',
  editBirthDate:'Mengubah tanggal lahir',account:'Mengelola login: aktifkan, atur ulang PIN, nonaktifkan',conversion:'Memutuskan permintaan akun mandiri'}
const today=()=>new Date().toLocaleDateString('sv-SE')
const PIN=/^[0-9]{6,12}$/
const USERNAME=/^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/

/** Sama dengan aturan server. Server tetap menjadi penentu, ini hanya memberi tahu lebih cepat. */
export function weakPin(pin:string) {
  if (/^(\d)\1+$/.test(pin)) return true
  const steps=[...pin].map((c,i,all)=>i?Number(c)-Number(all[i-1]):0).slice(1)
  return steps.every(s=>s===1) || steps.every(s=>s===-1)
}
export function pinProblem(pin:string,confirm?:string) {
  if (!PIN.test(pin)) return 'Gunakan PIN 6–12 angka.'
  if (weakPin(pin)) return 'PIN terlalu mudah ditebak. Hindari angka berulang atau berurutan.'
  if (confirm!==undefined && pin!==confirm) return 'Kedua PIN harus sama.'
}

function Badges({child}:{child:Child}) {
  return <>
    <Badge>{ageLabel[child.ageCategory]}</Badge>{' '}
    <Badge tone={child.accountState==='managed'?'accent':'soft'}>{stateLabel[child.accountState]}</Badge>{' '}
    <Badge>{child.supervised?'Ada wali':'Belum ada wali'}</Badge>
  </>
}

function AddChild({family,ask,busy}:{family:Family,ask:Ask,busy:boolean}) {
  const [name,setName]=useState('')
  const [born,setBorn]=useState('')
  const [layout,setLayout]=useState<Layout>('child')
  const [problem,setProblem]=useState<{name?:string,born?:string}>({})
  const nameRef=useRef<HTMLInputElement>(null)
  const bornRef=useRef<HTMLInputElement>(null)
  function submit(e:FormEvent) {
    e.preventDefault()
    const label=name.trim()
    const found:{name?:string,born?:string}={}
    if (!label || Array.from(label).length>100) found.name='Masukkan nama sepanjang 1–100 karakter.'
    if (born && born>today()) found.born='Tanggal lahir tidak boleh di masa depan.'
    setProblem(found)
    if (found.name) return void nameRef.current?.focus()
    if (found.born) return void bornRef.current?.focus()
    ask('Buat profil anak?',label+' akan menjadi anggota '+family.label+' tanpa login. Kamu perlu menunjuk wali terverifikasi sebelum akun kelolaan bisa dibuat.',async()=>{
      await api('spaces/'+family.id+'/children',{displayName:label,layout,...(born?{bornOn:born}:{})},'POST')
      setName(''); setBorn(''); setLayout('child')
    },'Profil anak dibuat.')
  }
  return <Panel title="Tambah profil anak" description="Profil dibuat tanpa login. Tanggal lahir boleh dikosongkan dan tidak akan ditebak.">
    <form className="rk-stack" onSubmit={submit} noValidate>
      <Input label="Nama panggilan" ref={nameRef} value={name} maxLength={100} required error={problem.name}
        onChange={e=>setName(e.target.value)}/>
      <DateInput label="Tanggal lahir (opsional)" ref={bornRef} value={born} max={today()} error={problem.born}
        hint="Anak berusia 18 tahun ke atas tidak dapat dibuat sebagai profil anak." onChange={e=>setBorn(e.target.value)}/>
      <Select label="Tampilan" value={layout} onChange={e=>setLayout(e.target.value as Layout)}>
        {Object.entries(layoutLabel).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </Select>
      <div className="rk-actions"><Button type="submit" disabled={busy}>Buat profil anak</Button></div>
    </form>
  </Panel>
}

export function ChildList({family,ask,busy}:{family:Family,ask:Ask,busy:boolean}) {
  const root='/keluarga/'+family.id+'/anak/'
  const {data,placeholder}=useResource<Child[]>('spaces/'+family.id+'/children',true,10000)
  const manager=family.membership.permissions.includes('edit')
  return <>
    <Panel title="Profil anak" description="Owner dan Admin melihat semua profil anak. Wali terverifikasi melihat anak yang diwalikannya.">
      {!data?placeholder:!data.length?<p>{manager?'Belum ada profil anak. Tambahkan di bawah.':'Tidak ada profil anak yang bisa kamu kelola.'}</p>:
        <ul className="rk-list">{data.map(c=><DataRow key={c.id} title={c.displayName} meta={<Badges child={c}/>}
          actions={<Link className="rk-btn rk-soft" href={root+c.id} aria-label={'Kelola '+c.displayName}>Kelola</Link>}/>)}</ul>}
    </Panel>
    {manager && <AddChild family={family} ask={ask} busy={busy}/>}
    <Notice>Hubungan keluarga seperti ayah, ibu atau kakek tidak otomatis menjadi wali. Wali ditunjuk dan diverifikasi secara terpisah.</Notice>
  </>
}

function Profile({family,child,ask,busy}:{family:Family,child:Child,ask:Ask,busy:boolean}) {
  const [name,setName]=useState(child.displayName)
  const [born,setBorn]=useState(child.bornOn??'')
  const [layout,setLayout]=useState<Layout>(child.layout)
  const [problem,setProblem]=useState('')
  const input=useRef<HTMLInputElement>(null)
  const canBorn=child.permissions.includes('editBirthDate')
  function submit(e:FormEvent) {
    e.preventDefault()
    const label=name.trim()
    if (!label || Array.from(label).length>100) { setProblem('Masukkan nama sepanjang 1–100 karakter.'); return void input.current?.focus() }
    if (canBorn && born && born>today()) { setProblem('Tanggal lahir tidak boleh di masa depan.'); return }
    setProblem('')
    const body:Schema['PutSpacesSpaceIdChildrenChildIdDto']={}
    if (label!==child.displayName) body.displayName=label
    if (layout!==child.layout) body.layout=layout
    if (canBorn && born && born!==child.bornOn) body.bornOn=born
    if (!Object.keys(body).length) { setProblem('Belum ada yang berubah.'); return }
    ask('Simpan perubahan?','Perubahan profil '+child.displayName+' berlaku untuk keluarga yang melihat profil ini.',
      ()=>api('spaces/'+family.id+'/children/'+child.id,body,'PUT'))
  }
  return <Panel title="Profil">
    <form className="rk-stack" onSubmit={submit} noValidate>
      <Input label="Nama panggilan" ref={input} value={name} maxLength={100} required error={problem||undefined} onChange={e=>setName(e.target.value)}/>
      {canBorn && <DateInput label="Tanggal lahir" value={born} max={today()} onChange={e=>setBorn(e.target.value)}
        hint="Usia dihitung dari tanggal ini. Kosongkan tidak mengubah apa pun."/>}
      <Select label="Tampilan" value={layout} onChange={e=>setLayout(e.target.value as Layout)}>
        {Object.entries(layoutLabel).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </Select>
      <div className="rk-actions"><Button type="submit" disabled={busy}>Simpan perubahan</Button></div>
    </form>
  </Panel>
}

function Guardians({family,child,ask,busy}:{family:Family,child:Child,ask:Ask,busy:boolean}) {
  const members=useResource<Person[]>('spaces/'+family.id+'/members',true,10000)
  const children=useResource<Child[]>('spaces/'+family.id+'/children',true,10000)
  const [pick,setPick]=useState('')
  const [sure,setSure]=useState(false)
  const [problem,setProblem]=useState('')
  const [own,setOwn]=useState(false)
  const [declProblem,setDeclProblem]=useState('')
  const can=child.permissions.includes('guardians')
  const guardians=child.guardians??[]
  const taken=new Set([...guardians.map(g=>g.id),...(children.data??[]).map(c=>c.id)])
  const pool=(members.data??[]).filter(m=>!taken.has(m.id))
  const base='spaces/'+family.id+'/children/'+child.id+'/guardians/'
  const body=(step:'request'|'approve')=>({step,confirmed:true as const,setsAge:false as const})
  function declare(e:FormEvent) {
    e.preventDefault()
    if (!own) { setDeclProblem('Centang pernyataan tanggung jawab lebih dulu.'); return }
    setDeclProblem('')
    ask('Nyatakan wali deklaratif?','Kamu menjadi wali deklaratif '+child.displayName+'. Ini pernyataan sepihak dan bukan perwalian hukum. Peran ini tidak memberi akses ke diary privat.',
      async()=>{ await api(base+family.membership.id,{step:'declare',confirmed:true,responsibility:true,setsAge:false},'PUT'); setOwn(false) },'Wali deklaratif dicatat.')
  }
  function add(e:FormEvent) {
    e.preventDefault()
    if (!pick) { setProblem('Pilih anggota yang akan diajukan sebagai wali.'); return void document.getElementById('rk-guardian-pick')?.focus() }
    if (!sure) { setProblem('Centang pernyataan bahwa hubungan sudah kamu periksa.'); return }
    setProblem('')
    const who=pool.find(m=>m.id===pick)?.displayName??'Anggota ini'
    ask('Ajukan wali?',who+' diajukan sebagai wali '+child.displayName+'. Pengajuan belum memberi wewenang apa pun. Owner atau Admin lain yang bukan kamu dan bukan '+who+' harus menyetujuinya.',
      async()=>{ await api(base+pick,body('request'),'PUT'); setPick(''); setSure(false) },'Pengajuan wali dikirim.')
  }
  return <Panel title="Wali" description="Status wali bukan dari peran Owner atau Admin dan bukan dari hubungan keluarga. Wali diajukan, lalu disetujui pihak lain.">
    {!guardians.length?<p>Belum ada wali. Akun kelolaan tidak dapat diaktifkan sebelum ada wali yang disetujui.</p>:
      <ul className="rk-list">{guardians.map(g=><DataRow key={g.id} title={g.displayName}
        badge={<Badge tone={g.status==='pending'?'soft':'accent'}>{g.status==='verified'?'Wali terverifikasi':g.status==='declarative'?'Wali deklaratif':'Menunggu persetujuan'}</Badge>}
        meta={g.status==='pending'?'Diajukan oleh '+g.requestedBy:(g.status==='declarative'?'Dinyatakan ':'Disetujui ')+(g.verifiedAt?new Intl.DateTimeFormat('id-ID',{dateStyle:'long'}).format(new Date(g.verifiedAt)):'')}
        actions={<>
          {g.canApprove && <Button aria-label={'Setujui wali '+g.displayName} onClick={()=>ask('Setujui wali?',g.displayName+' menjadi wali '+child.displayName+'. Wali dapat mengelola profil dan login anak ini, tetapi peran wali tidak memberi akses ke diary privat, kesehatan, dokumen atau Drive.',
            ()=>api(base+g.id,body('approve'),'PUT'),'Wali disetujui.')}>Setujui</Button>}
          {can && <Button variant="soft" aria-label={(g.status==='pending'?'Batalkan pengajuan ':'Akhiri wali ')+g.displayName} onClick={()=>ask(g.status==='pending'?'Batalkan pengajuan?':'Akhiri status wali?',
            g.status==='pending'?'Pengajuan untuk '+g.displayName+' dibatalkan.':g.displayName+' tidak lagi dapat mengelola '+child.displayName+'. Bila tidak ada wali lain, login anak ikut berhenti sampai wali baru ditetapkan.',
            ()=>api(base+g.id,undefined,'DELETE'),g.status==='pending'?'Pengajuan dibatalkan.':'Status wali diakhiri.')}>{g.status==='pending'?'Batalkan':'Akhiri'}</Button>}
        </>}/>)}</ul>}
    {guardians.some(g=>g.status==='pending'&&!g.canApprove) && <Notice tone="warning">Pengajuan yang menunggu harus disetujui Owner atau Admin lain yang bukan pengaju dan bukan calon wali. Keluarga dengan satu pengelola memakai wali deklaratif (di bawah). Tidak ada cara mengeluarkan pengelola lain untuk melewati persetujuan.</Notice>}
    {can && child.ageCategory!=='adult' && child.ageCategory!=='elderly' && <form className="rk-stack" onSubmit={add} noValidate>
      <Select label="Ajukan wali" id="rk-guardian-pick" value={pick} onChange={e=>setPick(e.target.value)}>
        <option value="">Pilih anggota dewasa…</option>
        {pool.map(m=><option key={m.id} value={m.id}>{m.displayName}{m.id===family.membership.id?' (kamu)':''}</option>)}
      </Select>
      <label className="rk-check"><input type="checkbox" checked={sure} onChange={e=>setSure(e.target.checked)}/>
        <span>Saya sudah memeriksa hubungan wali ini di luar aplikasi. Ini pengakuan saya, bukan bukti perwalian hukum.</span></label>
      {problem && <p role="alert" className="rk-field-error">{problem}</p>}
      <small>Calon harus anggota aktif berusia 18 tahun ke atas dengan akun mandiri. Kamu boleh mengajukan dirimu sendiri, tetapi tidak dapat menyetujuinya.</small>
      <div className="rk-actions"><Button type="submit" disabled={busy}>Ajukan wali</Button></div>
    </form>}
    {child.canDeclare && <form className="rk-stack" onSubmit={declare} noValidate>
      <h3>Wali deklaratif</h3>
      <p>Untuk keluarga inti yang hanya punya satu pengelola. Kamu menyatakan dirimu bertanggung jawab atas profil ini. Ini bukan perwalian hukum dan bukan wali terverifikasi.</p>
      <ul><li>Boleh: mengelola profil, mengaktifkan login anak dan mengatur ulang PIN selama anak belum 18 tahun.</li>
        <li>Tidak boleh: membaca diary privat, membuka Diary Vault, menyetujui akun mandiri atau menaikkan dirimu menjadi wali terverifikasi.</li></ul>
      <label className="rk-check"><input type="checkbox" checked={own} onChange={e=>setOwn(e.target.checked)}/>
        <span>Saya menyatakan bertanggung jawab atas anak ini dan sudah memeriksa hubungan ini di luar aplikasi.</span></label>
      {declProblem && <p role="alert" className="rk-field-error">{declProblem}</p>}
      <div className="rk-actions"><Button type="submit" disabled={busy}>Nyatakan saya sebagai wali deklaratif</Button></div>
    </form>}
  </Panel>
}

function Account({family,child,ask,busy}:{family:Family,child:Child,ask:Ask,busy:boolean}) {
  const base='spaces/'+family.id+'/children/'+child.id+'/account'
  const [username,setUsername]=useState('')
  const [pin,setPin]=useState('')
  const [again,setAgain]=useState('')
  const [problem,setProblem]=useState<{username?:string,pin?:string}>({})
  const nameRef=useRef<HTMLInputElement>(null)
  const pinRef=useRef<HTMLInputElement>(null)
  const can=child.permissions.includes('account')
  const clear=()=>{ setPin(''); setAgain('') }
  function activate(e:FormEvent) {
    e.preventDefault()
    const found:{username?:string,pin?:string}={}
    if (!USERNAME.test(username.trim())) found.username='Username 3–30 karakter: huruf, angka, titik, garis bawah atau strip.'
    found.pin=pinProblem(pin,again)
    setProblem(found)
    if (found.username) return void nameRef.current?.focus()
    if (found.pin) return void pinRef.current?.focus()
    ask('Aktifkan akun kelolaan?',child.displayName+' dapat masuk dengan username dan PIN ini dan wajib menggantinya saat masuk pertama. Peran wali tidak memberi akses ke diary privat. Namun selama PIN ini belum diganti, siapa pun yang tahu PIN ini dapat masuk sebagai anak.',
      async()=>{ try { await api(base,{username:username.trim(),pin},'POST'); setUsername('') } finally { clear() } },'Akun kelolaan aktif.')
  }
  function reset(e:FormEvent) {
    e.preventDefault()
    const found=pinProblem(pin,again)
    setProblem({pin:found})
    if (found) return void pinRef.current?.focus()
    ask('Atur ulang PIN?','Semua perangkat '+child.displayName+' keluar dan anak wajib mengganti PIN baru saat masuk. Catatan keamanan: PIN yang kamu tentukan dapat dipakai masuk sebagai anak sampai diganti. Perlindungan diary setelah reset PIN belum tersedia (D-40).',
      async()=>{ try { await api(base+'/pin',{pin},'PUT') } finally { clear() } },'PIN diatur ulang.')
  }
  const pinFields=<>
    <PasswordInput label="PIN (6–12 angka)" ref={pinRef} value={pin} inputMode="numeric" autoComplete="new-password" maxLength={12}
      error={problem.pin} onChange={e=>setPin(e.target.value.replace(/\D/g,''))}/>
    <PasswordInput label="Ulangi PIN" value={again} inputMode="numeric" autoComplete="new-password" maxLength={12}
      onChange={e=>setAgain(e.target.value.replace(/\D/g,''))}/>
  </>
  const managed=child.accountState==='managed'
  return <Panel title="Login anak" description="Profil tetap sama saat login diaktifkan atau dinonaktifkan. Ruang pribadi dan riwayat tidak berubah.">
    {managed && <>
      <ul className="rk-list"><DataRow title={'Username: '+(child.username??'tersimpan')} meta={child.pinChangeRequired?'Anak belum mengganti PIN awal.':'PIN sudah diganti anak.'}/></ul>
      {!can && <Notice>Hanya wali sah yang bisa mengatur login anak.</Notice>}
    </>}
    {!managed && !can && <p>Login anak hanya bisa diaktifkan oleh wali terverifikasi.</p>}
    {can && !managed && (family.kind!=='core'?<Notice>Akun kelolaan hanya tersedia di keluarga inti.</Notice>:
      child.ageCategory==='unknown'?<Notice tone="warning">Isi tanggal lahir di bagian Profil lebih dulu.</Notice>:
      <form className="rk-stack" onSubmit={activate} noValidate>
        <Input label="Username" ref={nameRef} value={username} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={30}
          error={problem.username} hint="Dipakai anak untuk masuk. Tidak perlu email." onChange={e=>setUsername(e.target.value)}/>
        {pinFields}
        <div className="rk-actions"><Button type="submit" disabled={busy}>Aktifkan akun kelolaan</Button></div>
      </form>)}
    {can && managed && <>
      <form className="rk-stack" onSubmit={reset} noValidate><h3>Atur ulang PIN</h3>{pinFields}
        <div className="rk-actions"><Button type="submit" disabled={busy}>Atur ulang PIN</Button></div></form>
      <div className="rk-actions"><Button variant="soft" disabled={busy} onClick={()=>ask('Nonaktifkan login anak?',
        child.displayName+' tidak dapat masuk dan semua perangkatnya keluar. Profil, ruang pribadi dan diary tetap ada dan dapat diaktifkan lagi.',
        ()=>api(base,undefined,'DELETE'),'Login anak dinonaktifkan.')}>Nonaktifkan login</Button></div>
    </>}
  </Panel>
}

function Conversion({child}:{family:Family,child:Child,ask:Ask,busy:boolean}) {
  return <Panel title="Akun mandiri" description="Perpindahan ke akun mandiri belum tersedia.">
    <p>{child.accountState==='independent'?'Sudah memakai akun mandiri. Wali dan pengelola hanya melihat profil ini.':'Perpindahan ditahan sampai ada pembuktian identitas yang tidak bisa dipalsukan wali. PIN yang diatur wali tidak cukup membuktikan bahwa yang masuk adalah anak (D-44). Profil, ruang pribadi dan riwayat tidak berubah.'}</p>
    <Notice>Klaim profil tanpa login, akun mandiri lewat Google atau Apple dan pemulihan akun anak dewasa belum tersedia. Ketiganya menunggu keputusan (D-41, D-42).</Notice>
  </Panel>
}

export function ChildDetail({family,id,ask,busy}:{family:Family,id:string,ask:Ask,busy:boolean}) {
  const {data:child,placeholder}=useResource<Child>('spaces/'+family.id+'/children/'+id)
  if (!child) return <>{placeholder}<Link className="rk-btn rk-soft" href={'/keluarga/'+family.id+'/anak'}>Kembali ke daftar anak</Link></>
  const editable=child.permissions.includes('editName')
  return <>
    <Panel title={child.displayName} description="Ringkasan dan izin efektifmu menurut server."
      action={<Link className="rk-btn rk-soft" href={'/keluarga/'+family.id+'/anak'}>Semua anak</Link>}>
      <p><Badges child={child}/></p>
      <p>Izin efektifmu untuk profil ini:</p>
      <ul>{child.permissions.map(p=><li key={p}>{permissionLabel[p]}</li>)}</ul>
      <Notice>Peran dan status wali tidak mencakup diary privat, data kesehatan, dokumen, Google Drive atau refleksi AI. Catatan: PIN yang ditentukan wali dapat dipakai masuk sebagai anak, dan perlindungan diary setelah reset PIN belum tersedia (D-40).</Notice>
    </Panel>
    {editable && <Profile key={child.displayName+child.layout+(child.bornOn??'')} family={family} child={child} ask={ask} busy={busy}/>}
    <Guardians family={family} child={child} ask={ask} busy={busy}/>
    <Account family={family} child={child} ask={ask} busy={busy}/>
    <Conversion family={family} child={child} ask={ask} busy={busy}/>
  </>
}
