'use client'

import Link from 'next/link'
import { BookOpen, CalendarDays, Card, EmptyState, Smile } from '@rk/ui'
import { kindLabel } from './shell'
import type { Profile } from './session'

function hourIn(zone:string) {
  const hour=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:zone}).format(new Date())
  return Number(hour)
}
export function greeting(zone:string) {
  const hour=hourIn(zone)
  return hour<11 ? 'Selamat pagi' : hour<15 ? 'Selamat siang' : hour<18 ? 'Selamat sore' : 'Selamat malam'
}

export function RoomHome({profile}:{profile:Profile}) {
  const room=profile.activeSpace
  if (!room) return null
  const personal=room.kind==='personal'
  const today=new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:profile.zone}).format(new Date())
  return <>
    <section className="rk-hero" aria-labelledby="hero-title">
      <p className="rk-kicker">{personal ? today : kindLabel[room.kind]}</p>
      <h1 id="hero-title">{personal ? greeting(profile.zone)+(profile.hideName ? '' : ', '+profile.displayName) : room.label}</h1>
      <p>{personal ? 'Luangkan waktu sejenak untuk dirimu.' : 'Kelola anggota dan undangan di halaman keluarga.'}</p>
    </section>
    <div className="rk-grid">
      <Card>
        <h2>{personal ? 'Agenda hari ini' : 'Agenda keluarga'}</h2>
        <EmptyState icon={<CalendarDays/>} title="Belum ada agenda">
          Agenda dan pengingat tersedia di tahap berikutnya.
        </EmptyState>
      </Card>
      {personal ? <Card>
        <h2>Bagaimana harimu?</h2>
        <p className="rk-meta">Hanya saya · Hari ini</p>
        <EmptyState icon={<Smile/>} title="Pencatat mood belum tersedia">
          Catatan moodmu nanti hanya bisa dilihat olehmu.
        </EmptyState>
      </Card> : <Card>
        <h2>Anggota keluarga</h2>
        <Link className="rk-btn rk-soft" href={'/keluarga/'+room.id+'/anggota'}>Lihat anggota</Link>
      </Card>}
    </div>
    {personal && <section className="rk-journal" aria-labelledby="journal-title">
      <h2 id="journal-title"><BookOpen aria-hidden="true"/> Jurnal saya</h2>
      <p>Hal kecil apa yang membuatmu tersenyum hari ini?</p>
      {profile.accountKind==='independent'?<Link className="rk-btn rk-soft" href="/diary">Buka diary</Link>:
        <p className="rk-meta">Diary belum tersedia untuk akun kelolaan.</p>}
    </section>}
  </>
}
