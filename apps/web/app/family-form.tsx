'use client'

import { useRef, useState, type FormEvent } from 'react'
import { Button, DraftStatus, Emblem, ErrorState, Input, Loading, Panel, Select } from '@rk/ui'
import { api, type Ask, type Family } from './family-tools'
import { useDraft } from './draft'
import { kindLabel } from './shell'
import type { Profile, Schema } from './session'

const symbols={home:'Rumah',heart:'Hati',sun:'Mentari',leaf:'Daun'} as const
type Values=Schema['PostSpacesDto']

export function FamilyForm({profile,family,ask,busy}:{profile:Profile,family?:Family,ask:Ask,busy:boolean}) {
  const draft=useDraft(profile.activeSpace!.id,family?'family-settings':'new-family')
  const [values,update]=useState<Values>()
  const [error,setError]=useState('')
  const input=useRef<HTMLInputElement>(null)
  if(draft.failed) return <ErrorState retry={()=>location.reload()}>Draf belum dapat dimuat.</ErrorState>
  if(draft.initial===undefined) return <Loading>Memeriksa draf…</Loading>
  const base:Values={label:family?.label??'',zone:family?.zone??profile.zone,kind:family?.kind==='extended'?'extended':'core',emblem:family?.emblem??'home'}
  function saved():Values {
    try {
      const {label,zone,kind,emblem}=JSON.parse(draft.initial||'{}')
      if(typeof label==='string' && label.length<=120 && typeof zone==='string' && zone.length<=64 && ['core','extended'].includes(kind) && Object.hasOwn(symbols,emblem))
        return {label,zone,kind,emblem}
    } catch { /* Non-form data is never rendered as HTML. */ }
    return base
  }
  const form=values??saved()
  function change(part:Partial<Values>) {
    const next={...form,...part}
    setError(''); update(next); draft.change(JSON.stringify(next))
  }
  function submit(e:FormEvent) {
    e.preventDefault()
    const label=form.label.trim()
    if(!label || label.length>120) {setError('Masukkan nama keluarga sepanjang 1–120 karakter.'); input.current?.focus();return}
    const {zone,emblem,kind}=form
    ask(family?'Simpan perubahan?':'Buat keluarga?',family?
      'Nama dan lambang '+label+' akan terlihat oleh anggota. Zona waktu keluarga menjadi '+zone+'.':
      label+' · '+kindLabel[kind]+' · '+zone+'. Kamu akan menjadi Owner. Ruang pribadimu tetap tersedia.',async()=>{
      await draft.save()
      const result=family?await api<Family>('spaces/'+family.id,{zone,emblem,label}):
        await api<Family>('spaces',{kind,zone,emblem,label},'POST')
      // A successful mutation must never be replayed because draft cleanup failed.
      let cleared=true
      try {await draft.clear()} catch {cleared=false}
      update({...form,label})
      if(!cleared) setError('Keluarga tersimpan, tetapi draf lama belum dibersihkan.')
      if(!family) window.dispatchEvent(new CustomEvent('rk-switch',{detail:{id:result.id}}))
    })
  }
  return <Panel title={family?'Identitas keluarga':'Tentang keluarga'} description={'Draf hanya untukmu di '+profile.activeSpace!.label+'.'}>
    <form className="rk-stack" onSubmit={submit} noValidate>
      {!family && <Select label="Jenis keluarga" value={form.kind} onChange={e=>change({kind:e.target.value as Values['kind']})}>
        <option value="core">Keluarga inti</option><option value="extended">Keluarga besar</option></Select>}
      <Input label="Nama keluarga" ref={input} value={form.label} required maxLength={120} error={error||undefined}
        placeholder="Misalnya, Rumah Anggrek" onChange={e=>change({label:e.target.value})}/>
      <fieldset className="rk-symbols"><legend>Lambang keluarga</legend>
        <div className="rk-actions">{(Object.keys(symbols) as Family['emblem'][]).map(key=>
          <label key={key}><input type="radio" name="emblem" checked={form.emblem===key} onChange={()=>change({emblem:key})}/>
            <Emblem name={key}/>{symbols[key]}</label>)}</div>
      </fieldset>
      <Select label="Zona waktu" value={form.zone} onChange={e=>change({zone:e.target.value})}>
        {[...new Set(['Asia/Jakarta','Asia/Makassar','Asia/Jayapura',base.zone,form.zone])].map(z=><option key={z}>{z}</option>)}
      </Select>
      <DraftStatus>{draft.status}</DraftStatus>
      <div className="rk-actions"><Button type="submit" disabled={busy}>{family?'Simpan perubahan':'Buat keluarga'}</Button></div>
    </form>
  </Panel>
}
