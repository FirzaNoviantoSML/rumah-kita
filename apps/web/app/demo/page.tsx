'use client'

import {useEffect,useState} from 'react'
import './demo.css'
import {Brand,Card} from '@rk/ui'
import type {GuideResponse,DemoGuide} from '@rk/contracts'

export default function Home(){
  const [items,setItems]=useState<DemoGuide[]>([])
  const [status,setStatus]=useState<'loading'|'failed'|'ready'>('loading')
  const [attempt,setAttempt]=useState(0)
  const [choice,select]=useState('')
  useEffect(()=>{
    const ac=new AbortController()
    const timeout=setTimeout(()=>ac.abort(),10000)
    let active=true
    async function load(){
      setStatus('loading')
      try{
        const res=await fetch('/api/v1/demo/guides',{signal:ac.signal,cache:'no-store'})
        if(!res.ok) throw Error('API')
        const data:GuideResponse=await res.json()
        if(!Array.isArray(data.items)) throw Error('Format')
        if(active){setItems(data.items);setStatus('ready')}
      }catch{if(active)setStatus('failed')}
      finally{clearTimeout(timeout)}
    }
    void load()
    return ()=>{active=false;clearTimeout(timeout);ac.abort()}
  },[attempt])
  const selected=items.find(x=>x.id===choice)
  return <main className="demo">
    <header><Brand/><span className="label">Demo lokal</span></header>
    <section className="hero">
      <div className="label">Panduan keluarga</div>
      <h1>Sore ini, kita<br/>mau apa?</h1>
      <p>Pilih satu kegiatan sederhana untuk dinikmati bersama.</p>
      <a href="#ide">Lihat ide hari ini ↓</a>
    </section>
    <section id="ide" aria-live="polite">
      <h2>{selected?'Pilihan hari ini':'Ide untuk keluarga'}</h2>
      {status==='loading' && <p>Menyiapkan panduan…</p>}
      {status==='failed' && <Card><p>Panduan belum dapat dimuat. Periksa apakah API lokal dan database sudah berjalan.</p><button onClick={()=>setAttempt(n=>n+1)}>Coba lagi</button></Card>}
      {status==='ready' && !items.length && <Card><p>Belum ada panduan contoh. Jalankan pnpm db:seed dan muat ulang halaman.</p></Card>}
      {status==='ready' && <div className="cards">{items.map((item,i)=>
        <Card key={item.id}>
          <span className="topic" data-tone={i}>{item.topic}</span>
          <h3>{item.title}</h3><p>{item.body}</p>
          <button aria-pressed={choice===item.id} onClick={()=>select(choice===item.id?'':item.id)}>{choice===item.id?'✓ Dipilih · Batalkan':'Pilih kegiatan'}</button>
        </Card>
      )}</div>}
    </section>
    <footer>Pilihan ini hanya berlaku sampai halaman dimuat ulang.</footer>
  </main>
}
