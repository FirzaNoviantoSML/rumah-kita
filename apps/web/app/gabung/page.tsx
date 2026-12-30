'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import type { Html5Qrcode } from 'html5-qrcode'
import { Button, ErrorState, Input, Notice, Panel } from '@rk/ui'
import { Protected } from '../protected'
import { AppShell, kindLabel } from '../shell'
import { errorText, type Schema } from '../session'
import { api, useAction } from '../family-tools'

async function decodeImage(scanner:Html5Qrcode,file:File) {
  try { return await scanner.scanFile(file,false) }
  catch {
    // A chat app or screenshot can resample the QR grid. Retry locally at
    // whole multiples of the 41 modules, preserving the image aspect ratio.
    const image=await createImageBitmap(file)
    try {
      const canvas=document.createElement('canvas')
      const context=canvas.getContext('2d')
      if(!context) throw Error()
      for(const size of [410,205]) {
        const ratio=size/Math.max(image.width,image.height)
        canvas.width=Math.round(image.width*ratio)
        canvas.height=Math.round(image.height*ratio)
        context.drawImage(image,0,0,canvas.width,canvas.height)
        const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve))
        if(blob) {
          try { return await scanner.scanFile(new File([blob],'qr.png',{type:'image/png'}),false) }
          catch { /* Try the next scale. */ }
        }
      }
      throw Error()
    } finally { image.close() }
  }
}

function Join() {
  const router=useRouter()
  const [code,setCode]=useState('')
  const [preview,setPreview]=useState<Schema['InvitationPreview']>()
  const [error,setError]=useState('')
  const [reading,setReading]=useState(false)
  const [scanning,setScanning]=useState(false)
  const reader=useRef<Html5Qrcode|null>(null)
  const active=useRef(false)
  const scanId=useRef(0)
  // stop() can be requested while the browser is still asking for permission.
  async function release(scanner:Html5Qrcode) {
    try {await scanner.stop()} catch { /* A pending start is stopped when it resolves. */ }
  }
  const {ask,busy,feedback}=useAction()
  const input=useRef<HTMLInputElement>(null)
  async function stop(){
    scanId.current++
    const scanner=reader.current
    reader.current=null
    if(scanner) await release(scanner)
    if(active.current) setScanning(false)
  }
  useEffect(()=>{
    active.current=true
    return ()=>{active.current=false;void stop()}
  },[])
  async function review(value:string) {
    const token=value.trim()
    setError(''); setPreview(undefined)
    if(!/^[0-9a-f]{64}$/.test(token)) {setError('Kode undangan tidak sesuai. Periksa kembali QR atau kode.');input.current?.focus();return}
    setReading(true)
    try {
      const result=await api<Schema['InvitationPreview']>('invites/preview',{token},'POST')
      setCode(token);setPreview(result)
    }catch(e){setError(errorText(e,'Undangan tidak dapat diperiksa.'))}
    finally {setReading(false)}
  }
  async function scan(file?:File) {
    if(!file && !navigator.mediaDevices?.getUserMedia) {
      setError('Kamera tidak tersedia. Pilih gambar QR atau masukkan kode undangan.')
      return
    }
    const id=++scanId.current
    setScanning(true);setError('');setPreview(undefined)
    try {
      const {Html5Qrcode,Html5QrcodeSupportedFormats}=await import('html5-qrcode')
      if(!active.current || id!==scanId.current) return
      const scanner=new Html5Qrcode('qr-reader',{formatsToSupport:[Html5QrcodeSupportedFormats.QR_CODE],verbose:false})
      reader.current=scanner
      if(file) {
        const result=await decodeImage(scanner,file)
        if(id!==scanId.current) return
        await stop();await review(result)
      } else {
        await scanner.start({facingMode:'environment'},{fps:8},async text=>{
          if(reader.current!==scanner) return
          await stop()
          if(active.current) await review(text)
        },()=>{})
        if(reader.current!==scanner) await release(scanner)
      }
    } catch(e) {
      if(id!==scanId.current) return
      await stop()
      setError(file?'QR tidak terbaca. Coba gambar lain.':/NotAllowed|Permission/i.test(String(e))?
        'Izin kamera ditolak. Pilih gambar QR atau masukkan kode undangan.':
        'Kamera tidak tersedia. Pilih gambar QR atau masukkan kode undangan.')
    }
  }
  return <>
    <header className="rk-pagehead"><h1>Gabung keluarga</h1><p>Tinjau undangan sebelum mengirim permintaan.</p></header>
    {feedback}
    <Panel title="Pindai QR keluarga" description="Pemindaian dilakukan di perangkat ini. Gambar tidak diunggah.">
      <div id="qr-reader"/>
      {scanning?<Button onClick={()=>void stop()}>Hentikan pemindaian</Button>:<>
        <div className="rk-actions"><Button disabled={reading} onClick={()=>void scan()}>Buka kamera</Button></div>
        <Input label="Pilih gambar QR" type="file" accept="image/*" disabled={reading} onChange={e=>{
          const file=e.target.files?.[0];if(file)void scan(file)
        }}/>
        <form className="rk-stack" onSubmit={e=>{e.preventDefault();void review(code)}}>
          <Input ref={input} label="Kode undangan" autoComplete="off" value={code} disabled={reading}
            onChange={e=>{setCode(e.target.value);setPreview(undefined);setError('')}}/>
          <div><Button type="submit" variant="soft" busy={reading}>Periksa undangan</Button></div>
        </form>
      </>}
      {error && <ErrorState>{error}</ErrorState>}
    </Panel>
    {preview && <Panel title={preview.label} description={kindLabel[preview.kind]}>
      <Notice>Pengelola akan melihat nama tampilanmu untuk meninjau permintaan ini.</Notice>
      <div><Button disabled={busy} onClick={()=>ask('Kirim permintaan?', 'Ajukan diri untuk bergabung dengan '+preview.label+'. Kamu tetap bisa memakai ruang pribadi sambil menunggu.',async()=>{
        await api('join-requests',{token:code},'POST')
        router.replace('/gabung/status')
      },'Permintaan dikirim.')}>Ajukan bergabung</Button></div>
    </Panel>}
    <div className="rk-actions"><Link className="rk-btn rk-soft" href="/gabung/status">Lihat status</Link>
      <Link className="rk-btn rk-quiet" href="/ruang">Pilih ruang</Link></div>
  </>
}
export default function Page(){
  return <Protected also={['/gabung']}>{profile=><AppShell profile={profile}><Join/></AppShell>}</Protected>
}
