'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Badge, Button, DataRow, ErrorState, Loading, Modal, Notice, Panel, SocialButton, Toast } from '@rk/ui'
import { ReauthForm } from '../reauth'
import { Protected } from '../protected'
import { ChildPin } from '../child-pin'
import { AppShell } from '../shell'
import { ApiError, deviceSessions, errorText, identities, logoutEverywhere, logoutOthers,
  dropLocalSession, protectedRequest, revokeDevice, startLink, takeNotice, unlinkIdentity, type Provider, type Schema } from '../session'

type Identity=Schema['Identity']
type Device=Schema['DeviceSession']
const providerName:Record<Identity['provider'],string>={email:'Email dan kata sandi',google:'Google',apple:'Apple'}

function ago(iso:string) {
  const minutes=Math.round((Date.now()-new Date(iso).getTime())/60000)
  const format=new Intl.RelativeTimeFormat('id',{numeric:'auto'})
  if (Math.abs(minutes)<1) return 'baru saja'
  if (minutes<60) return format.format(-minutes,'minute')
  if (minutes<1440) return format.format(-Math.round(minutes/60),'hour')
  return format.format(-Math.round(minutes/1440),'day')
}

function Account() {
  const router=useRouter()
  const [people,setPeople]=useState<Identity[]>()
  const [devices,setDevices]=useState<Device[]>()
  const [loadError,setLoadError]=useState('')
  const [attempt,reload]=useState(0)
  const [done,setDone]=useState<string>()
  const [problem,setProblem]=useState('')
  const [working,setWorking]=useState('')
  const [reauth,setReauth]=useState<{again:()=>Promise<void>,origin:HTMLElement|null}>()
  const [confirm,setConfirm]=useState<'others'|'all'|'close'>()

  useEffect(()=>{ setDone(takeNotice()) },[])
  useEffect(()=>{
    let active=true
    void (async ()=>{
      try {
        const [a,b]=await Promise.all([identities(),deviceSessions()])
        if (!active) return
        setPeople(a.items)
        setDevices(b.items)
        setLoadError('')
      } catch(error) {
        if (!active) return
        if (error instanceof ApiError && error.status===401) router.replace('/masuk')
        else setLoadError(errorText(error,'Pengaturan akun belum bisa dimuat.'))
      }
    })()
    return ()=>{active=false}
  },[attempt,router])
  const refresh=useCallback(()=>reload(n=>n+1),[])

  // Runs an action. When the server asks for a fresh verification, show the dialog and run it again afterwards.
  const guarded=useCallback(async (label:string,action:()=>Promise<void>,success?:string)=>{
    // Remember the control that started this, before it turns busy, so the dialog can hand focus back.
    const origin=document.activeElement instanceof HTMLElement && document.activeElement!==document.body ? document.activeElement : null
    setWorking(label)
    setProblem('')
    setDone(undefined)
    try {
      await action()
      if (success) setDone(success)
      refresh()
    } catch(error) {
      if (error instanceof ApiError && error.code==='REAUTH_REQUIRED') setReauth({again:()=>guarded(label,action,success),origin})
      else if (error instanceof ApiError && error.status===401) router.replace('/masuk')
      else setProblem(errorText(error,'Tindakan belum berhasil. Coba lagi.'))
    } finally { setWorking('') }
  },[refresh,router])

  const goToProvider=useCallback((provider:Provider,purpose:'link'|'reauth')=>guarded('provider:'+provider,async ()=>{
    const {authorizationUrl}=await startLink(provider,purpose)
    const target=new URL(authorizationUrl)
    if (target.protocol!=='https:' && target.protocol!=='http:') throw new Error('protocol')
    window.location.assign(target.toString())
    await new Promise(()=>{}) // The page is leaving. Keep the button busy until it does.
  }),[guarded])

  const hasPassword=!!people?.some(item=>item.provider==='email')
  const linked=new Set(people?.map(item=>item.provider))
  const others=devices?.filter(item=>!item.current) ?? []

  return <>
    <header className="rk-pagehead"><h1>Pengaturan akun</h1><p>Atur cara masuk dan perangkat yang sedang terhubung ke akunmu.</p></header>
    <div aria-live="polite" className="rk-flash">{done && <Toast>{done}</Toast>}{problem && <ErrorState>{problem}</ErrorState>}</div>
    {loadError ? <ErrorState retry={refresh}>{loadError}</ErrorState> : !people || !devices ? <Loading>Memuat pengaturan…</Loading> : <>
      <Panel title="Cara masuk" description="Kamu bisa memakai lebih dari satu. Menghubungkan atau memutus perlu verifikasi ulang.">
        <ul className="rk-list">
          {people.map(item=><DataRow key={item.id} title={providerName[item.provider]} meta={item.label}
            actions={<Button variant="soft" disabled={!item.canUnlink || !!working} busy={working==='unlink:'+item.id}
              title={item.canUnlink ? undefined : 'Satu metode masuk harus tetap ada.'}
              aria-label={'Putuskan '+providerName[item.provider]}
              onClick={()=>void guarded('unlink:'+item.id,()=>unlinkIdentity(item.id),providerName[item.provider]+' diputus.')}>Putuskan</Button>}/>)}
        </ul>
        {people.length===1 && <Notice>Ini satu-satunya cara masuk. Hubungkan penyedia lain agar kamu tetap bisa masuk bila satu cara tidak tersedia.</Notice>}
        <div className="rk-socials">
          {(['google','apple'] as const).filter(provider=>!linked.has(provider)).map(provider=>
            <SocialButton key={provider} provider={provider} busy={working==='provider:'+provider} disabled={!!working}
              aria-label={'Hubungkan '+providerName[provider]} onClick={()=>void goToProvider(provider,'link')}>Hubungkan {providerName[provider]}</SocialButton>)}
        </div>
      </Panel>
      <Panel title="Perangkat dan sesi" description="Sesi berlaku paling lama 30 hari sejak masuk. Perangkat ini ditandai.">
        <ul className="rk-list">
          {devices.map(item=><DataRow key={item.id} title={item.label} badge={item.current ? <Badge tone="accent">Perangkat ini</Badge> : undefined}
            meta={<>Masuk lewat {providerName[item.via].toLowerCase()} · aktif {ago(item.lastSeenAt)}</>}
            actions={item.current ? undefined : <Button variant="soft" disabled={!!working} busy={working==='revoke:'+item.id}
              aria-label={'Keluarkan '+item.label}
              onClick={()=>void guarded('revoke:'+item.id,()=>revokeDevice(item.id),'Perangkat dikeluarkan.')}>Keluarkan</Button>}/>)}
        </ul>
        <div className="rk-actions">
          <Button variant="soft" disabled={!others.length || !!working} busy={working==='others'} onClick={()=>setConfirm('others')}>Keluar dari perangkat lain</Button>
          <Button variant="soft" disabled={!!working} busy={working==='all'} onClick={()=>setConfirm('all')}>Keluar dari semua perangkat</Button>
        </div>
      </Panel>
      <Panel title="Tutup akun" description="Alihkan semua kepemilikan keluarga terlebih dahulu, termasuk keluarga yang diarsipkan.">
        <Button variant="soft" disabled={!!working} onClick={()=>setConfirm('close')}>Tutup akun</Button>
      </Panel>
    </>}
    {confirm==='close' && <Modal title="Tutup akun ini?" onClose={()=>setConfirm(undefined)}>
      <p>Semua sesi berakhir dan kamu keluar dari semua keluarga. Data pribadi tetap disimpan sesuai kebijakan retensi. Kamu tidak dapat masuk lagi.</p>
      <div className="rk-actions"><Button variant="quiet" onClick={()=>setConfirm(undefined)}>Batal</Button>
        <Button onClick={()=>{setConfirm(undefined); void guarded('close',async()=>{
          await protectedRequest('me/account',undefined,'DELETE')
          dropLocalSession()
          router.replace('/masuk')
        })}}>Ya, tutup akun</Button></div>
    </Modal>}
    {reauth && <Modal title="Konfirmasi dulu" returnFocus={reauth.origin} onClose={()=>setReauth(undefined)}>
      <ReauthForm hasPassword={hasPassword} providers={[...linked].filter((p):p is Provider=>p!=='email')}
        onProvider={provider=>{ setReauth(undefined); void goToProvider(provider,'reauth') }}
        onDone={()=>{ const next=reauth; setReauth(undefined); void next.again() }}/>
    </Modal>}
    {confirm && confirm!=='close' && <Modal title={confirm==='all' ? 'Keluar dari semua perangkat?' : 'Keluar dari perangkat lain?'} onClose={()=>setConfirm(undefined)}>
      <p>{confirm==='all' ? 'Semua perangkat, termasuk ini, akan keluar. Kamu perlu masuk lagi.' : 'Perangkat ini tetap masuk. Perangkat lain perlu masuk lagi.'}</p>
      <div className="rk-actions">
        <Button variant="quiet" onClick={()=>setConfirm(undefined)}>Batal</Button>
        <Button onClick={()=>{
          const kind=confirm
          setConfirm(undefined)
          void guarded(kind,async ()=>{
            if (kind==='all') { await logoutEverywhere(); router.replace('/masuk') }
            else await logoutOthers()
          },kind==='others' ? 'Perangkat lain dikeluarkan.' : undefined)
        }}>{confirm==='all' ? 'Keluar semua' : 'Keluar dari perangkat lain'}</Button>
      </div>
    </Modal>}
  </>
}

export default function Page() {
  return <Protected also={['/akun']}>{profile=><AppShell profile={profile} section="account">{profile.accountKind==='managed'?<ChildPin profile={profile}/>:<Account/>}</AppShell>}</Protected>
}
