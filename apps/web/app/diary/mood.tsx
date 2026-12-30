import {useEffect,useState,type FormEvent} from 'react'
import {Button,ErrorState,Input,Loading,Modal,Notice,Panel} from '@rk/ui'
import {ApiError,type Schema} from '../session'
import {moodDayId,openPrivate,sealPrivate,type Keys} from '../vault-client'
import {vaultRequest} from './vault-request'

const domain='rk-private-mood-v1'
const labels=['','Sangat berat','Berat','Biasa saja','Baik','Sangat baik']
const isDay=(day:string)=>/^\d{4}-\d{2}-\d{2}$/.test(day)&&!Number.isNaN(Date.parse(day))
type MoodForm={day:string;value:number;note:string}
type MoodRecord={id:string;revision:number;data?:MoodForm}

export function Mood({keys,today,selected,close}:{keys:Keys;today:string;selected?:string;close:()=>void}) {
  const [items,setItems]=useState<MoodRecord[]>()
  const [form,setForm]=useState<MoodForm>({day:selected??today,value:0,note:''})
  const [month,setMonth]=useState((selected??today).slice(0,7))
  const [busy,setBusy]=useState(false)
  const [attempt,retry]=useState(0)
  const [confirm,setConfirm]=useState(false)
  const [error,setError]=useState('')
  const [status,setStatus]=useState('')
  function failed(failure:unknown,message:string) {
    if(failure instanceof ApiError&&[401,403].includes(failure.status))close()
    else setError(failure instanceof ApiError&&failure.status===409?'Mood sudah berubah. Muat ulang riwayat.':message)
  }

  useEffect(()=>{
    let active=true
    async function load(){
      const {items}=await vaultRequest<Schema['PrivateMoodPage']>(keys,['mood','list',null,null,null],'me/moods','GET')
      const opened=await Promise.all(items.map(async ({id,revision,ciphertext})=>{
        if(ciphertext===null)return {id,revision}
        const data:MoodForm=JSON.parse(await openPrivate(keys,domain,[id,revision],ciphertext))
        if(!isDay(data.day)||!(data.value>=1&&data.value<=5)||!Number.isInteger(data.value)||
          typeof data.note!=='string'||await moodDayId(keys,data.day)!==id)throw Error()
        return {id,revision,data}
      }))
      if(!active)return
      setItems(opened)
      setForm(current=>opened.find(item=>item.data?.day===current.day)?.data??{day:current.day,value:0,note:''})
    }
    void load().catch(failure=>{ if(active)failed(failure,'Riwayat mood belum bisa dimuat.') })
    return ()=>{active=false}
  },[keys,attempt])

  function choose(day:string){
    if(!isDay(day)||day>today)return
    setError('')
    setStatus('')
    setMonth(day.slice(0,7))
    setForm(items?.find(item=>item.data?.day===day)?.data??{day,value:0,note:''})
  }

  async function save(erase=false){
    if(busy||!items||!isDay(form.day)||form.day>today||!form.value)return
    setError('');setStatus('');setBusy(true)
    try {
      const id=await moodDayId(keys,form.day)
      const existing=items.find(item=>item.id===id)
      const revision=existing?.revision??null
      const path='me/moods'+(existing?'/'+id:'')
      if(erase&&existing?.data){
        await vaultRequest(keys,['mood','delete',id,revision,null],path,'DELETE',undefined,
          {'X-Mood-Revision':String(revision)})
        setStatus('Mood dihapus.')
      }else if(!erase){
        const ciphertext=await sealPrivate(keys,domain,[id,(revision??0)+1],JSON.stringify(form))
        await vaultRequest(keys,['mood',existing?'update':'create',id,revision,ciphertext],path,existing?'PUT':'POST',
          existing?{revision,ciphertext}:{id,ciphertext})
        setStatus('Mood tersimpan.')
      }
      setConfirm(false)
      retry(n=>n+1)
    }catch(failure){setConfirm(false);failed(failure,'Mood belum bisa disimpan. Coba lagi.')}
    finally{setBusy(false)}
  }

  const first=new Date(month+'-01T00:00:00Z')
  const count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()
  const title=new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric',timeZone:'UTC'}).format(first)
  const history=items?.flatMap(item=>item.data?.day.startsWith(month)?[item.data]:[]).sort((a,b)=>b.day.localeCompare(a.day))
  function shift(amount:number){
    first.setUTCMonth(first.getUTCMonth()+amount)
    setMonth(first.toISOString().slice(0,7))
  }
  return <section className="rk-stack" aria-label="Mood pribadi">
    <Panel title="Mood pribadi">
      {error&&<ErrorState retry={()=>{setError('');retry(n=>n+1)}}>{error}</ErrorState>}
      {status&&<p role="status">{status}</p>}
      {!items&&!error&&<Loading>Menyiapkan catatan mood…</Loading>}
      {items&&<form className="rk-stack" onSubmit={(event:FormEvent)=>{event.preventDefault();void save()}}>
        <Input type="date" label="Tanggal mood" required max={today} value={form.day} disabled={busy}
          onChange={event=>choose(event.target.value)}/>
        <div className="rk-field"><label htmlFor="rk-mood-value">Bagaimana perasaanmu?</label>
          <select id="rk-mood-value" required value={form.value||''} disabled={busy}
            onChange={event=>setForm({...form,value:Number(event.target.value)})}>
            <option value="">Pilih perasaan</option>
            {labels.slice(1).map((label,index)=><option key={label} value={index+1}>{label}</option>)}
          </select>
        </div>
        <div className="rk-field"><label htmlFor="rk-mood-note">Catatan mood (opsional)</label>
          <textarea id="rk-mood-note" autoComplete="off" spellCheck={false} maxLength={500} rows={3}
            value={form.note} disabled={busy} onChange={event=>setForm({...form,note:event.target.value})}/>
        </div>
        <div className="rk-actions"><Button type="submit" busy={busy} disabled={!form.value}>Simpan mood</Button>
          {items.some(item=>item.data?.day===form.day)&&<Button variant="quiet" disabled={busy} onClick={()=>setConfirm(true)}>Hapus mood</Button>}
        </div>
      </form>}
    </Panel>
    {items&&<Panel title="Kalender mood">
      <div className="rk-actions">
        <Button variant="quiet" disabled={busy} onClick={()=>shift(-1)}>Bulan sebelumnya</Button>
        <strong aria-live="polite">{title}</strong>
        <Button variant="quiet" disabled={busy||month>=today.slice(0,7)} onClick={()=>shift(1)}>Bulan berikutnya</Button>
      </div>
      <div className="rk-mood-calendar" role="group" aria-label={title}>
        {['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(day=><span key={day}>{day}</span>)}
        {Array.from({length:(first.getUTCDay()+6)%7},(_,i)=><span key={'blank'+i} aria-hidden="true"/>)}
        {Array.from({length:count},(_,i)=>{
          const day=month+'-'+String(i+1).padStart(2,'0')
          const mood=history?.find(item=>item.day===day)
          return <button type="button" key={day} disabled={busy||day>today}
            aria-label={(i+1)+' '+title+(mood?', '+labels[mood.value]:'')} aria-pressed={day===form.day}
            onClick={()=>choose(day)}>{i+1}{mood&&<span aria-hidden="true">·</span>}</button>
        })}
      </div>
      {!history?.length?<Notice>Belum ada mood di bulan ini.</Notice>:<ul className="rk-stack">
        {history.map(item=><li key={item.day}>
          <Button variant="quiet" disabled={busy} onClick={()=>choose(item.day)}>{item.day} · {labels[item.value]}</Button>
        </li>)}
      </ul>}
    </Panel>}
    {confirm&&<Modal title="Hapus catatan mood?" onClose={()=>setConfirm(false)}>
      <Button busy={busy} onClick={()=>void save(true)}>Konfirmasi hapus mood</Button>
      <Button variant="quiet" onClick={()=>setConfirm(false)}>Batal</Button>
    </Modal>}
  </section>
}
