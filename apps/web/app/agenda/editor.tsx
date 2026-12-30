'use client'

import { useState, type FormEvent } from 'react'
import { Button, ErrorState, Input, Panel, Select } from '@rk/ui'
import { category, type Context, type Form } from './calendar-data'

const reminderOptions=[['','Tanpa pengingat'],['0','Saat dimulai'],['15','15 menit sebelumnya'],
  ['60','1 jam sebelumnya'],['1440','1 hari sebelumnya'],['10080','1 minggu sebelumnya']]

export function Editor({form,context,status,error,saving,change,save,discard}:{
  form:Form;context:Context;status:string;error:string;saving:boolean;
  change:(form:Form)=>void;save:()=>void;discard:()=>void
}){
  const [skip,setSkip]=useState('')
  const [skipError,setSkipError]=useState('')
  const special=form.kind==='special'
  function field<K extends keyof Form>(key:K,value:Form[K]){change({...form,[key]:value})}
  function addException(){
    if (!skip||form.exceptions.includes(skip)){setSkipError('Pilih tanggal pengecualian yang berbeda.');return}
    if (skip<form.day||(form.until&&skip>form.until)){setSkipError('Pilih tanggal dalam rentang pengulangan.');return}
    field('exceptions',[...form.exceptions,skip].sort())
    setSkip('')
    setSkipError('')
  }
  function submit(event:FormEvent){event.preventDefault();save()}

  return <Panel title={form.id?'Ubah '+category(form.kind).toLowerCase():'Buat '+category(form.kind).toLowerCase()}>
    {error&&<ErrorState>{error}</ErrorState>}
    <form className="rk-stack" onSubmit={submit}>
      <Input label="Judul" value={form.title} required maxLength={120} onChange={e=>field('title',e.target.value)}/>
      {special?<Select label="Jenis hari spesial" value={form.specialType}
        onChange={e=>field('specialType',e.target.value as Form['specialType'])}>
        <option value="birthday">Ulang tahun</option><option value="anniversary">Hari jadi</option><option value="other">Tanggal khusus</option>
      </Select>:<label className="rk-check"><input type="checkbox" checked={form.allDay}
        onChange={e=>field('allDay',e.target.checked)}/> Sepanjang hari</label>}
      <div className="rk-agenda-fields">
        <Input label={special?'Tanggal spesial':'Tanggal mulai'} type="date" value={form.day} required
          onChange={e=>change({...form,day:e.target.value,lastDay:!form.lastDay||form.lastDay===form.day?e.target.value:form.lastDay})}/>
        {!special&&form.allDay&&<Input label="Sampai dengan tanggal" type="date" value={form.lastDay} min={form.day}
          required onChange={e=>field('lastDay',e.target.value)}/>}
        {!form.allDay&&<>
          <Input label="Jam mulai" type="time" required value={form.startTime} onChange={e=>field('startTime',e.target.value)}/>
          <Input label="Tanggal selesai" type="date" value={form.lastDay} min={form.day} required={!!form.endTime}
            onChange={e=>field('lastDay',e.target.value)}/>
          <Input label="Jam selesai" type="time" value={form.endTime} onChange={e=>field('endTime',e.target.value)}/>
        </>}
        <Input label="Zona waktu agenda" value={form.zone} required maxLength={64} list="agenda-zones"
          onChange={e=>field('zone',e.target.value)}/>
        <datalist id="agenda-zones">{[...new Set([context.zone,'Asia/Jakarta','Asia/Makassar','Asia/Jayapura','UTC','America/New_York'])]
          .map(zone=><option key={zone} value={zone}/>)}</datalist>
      </div>
      {form.audience==='private'?<p className="rk-agenda-privacy">Pembaca · Hanya saya</p>:<>
        <Select label="Siapa yang boleh melihat?" required value={form.audience}
          onChange={e=>field('audience',e.target.value as Form['audience'])}>
          <option value="">Pilih pembaca</option><option value="selected">Peserta pilihan</option>
          <option value="family">Anggota keluarga yang aktif sekarang</option>
        </Select>
        {form.audience==='selected'&&<fieldset className="rk-symbols"><legend>Peserta</legend>
          {context.participants.length?context.participants.map(member=><label key={member.id}>
            <input type="checkbox" checked={form.participantIds.includes(member.id)}
              onChange={e=>field('participantIds',e.target.checked?[...form.participantIds,member.id]:form.participantIds.filter(id=>id!==member.id))}/>
            {member.displayName}
          </label>):<p>Belum ada anggota yang dapat dipilih.</p>}
        </fieldset>}
      </>}
      <div className="rk-agenda-fields">
        <Select label="Pengulangan" value={form.recurrence} onChange={e=>field('recurrence',e.target.value as Form['recurrence'])}>
          <option value="none">Sekali</option>{!special&&<>
            <option value="daily">Setiap hari</option><option value="weekly">Setiap minggu</option>
            <option value="monthly">Setiap bulan</option></>}<option value="yearly">Setiap tahun</option>
        </Select>
        <Select label="Pengingat dalam aplikasi" value={form.reminder} onChange={e=>field('reminder',e.target.value)}>
          {reminderOptions.map(([key,label])=><option key={key} value={key}>{label}</option>)}
          {form.reminder&&!reminderOptions.some(([key])=>key===form.reminder)&&<option value={form.reminder}>{form.reminder} menit sebelumnya</option>}
        </Select>
      </div>
      {form.recurrence!=='none'&&<>
        <Input label="Ulangi sampai" type="date" min={form.day} value={form.until} onChange={e=>field('until',e.target.value)}/>
        <div className="rk-agenda-fields">
          <Input label="Tanggal pengecualian" type="date" min={form.day} max={form.until||undefined}
            value={skip} onChange={e=>setSkip(e.target.value)}/>
          <Button variant="soft" onClick={addException}>Lewati tanggal ini</Button>
        </div>
        {skipError&&<ErrorState>{skipError}</ErrorState>}
        {form.exceptions.length>0&&<ul className="rk-agenda-exceptions">{form.exceptions.map(day=><li key={day}>
          <Button variant="quiet" onClick={()=>field('exceptions',form.exceptions.filter(value=>value!==day))}>
            Hapus pengecualian {day}
          </Button></li>)}</ul>}
      </>}
      {status&&<small role="status" className="rk-draft">{status}</small>}
      <div className="rk-actions">
        <Button type="submit" busy={saving} disabled={form.audience==='selected'&&!form.participantIds.length}>Simpan</Button>
        <Button variant="quiet" disabled={saving} onClick={discard}>Buang draf</Button>
      </div>
    </form>
  </Panel>
}
