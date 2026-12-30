'use client'

import Link from 'next/link'
import { DataRow, Panel } from '@rk/ui'
import { Protected } from '../../protected'
import { AppShell } from '../../shell'
import type { Schema } from '../../session'
import { useResource } from '../../family-tools'

const status={pending:'Menunggu persetujuan',approved:'Disetujui',rejected:'Ditolak',cancelled:'Dibatalkan',expired:'Kedaluwarsa'}
function Status() {
  const {data,placeholder}=useResource<Schema['JoinRequest'][]>('me/join-requests',true)
  return <>
    <header className="rk-pagehead"><h1>Status permintaan</h1><p>Kamu bisa menggunakan ruang pribadi sambil menunggu.</p></header>
    <Panel title="Riwayat bergabung">{!data?placeholder:!data.length?<p>Belum ada permintaan.</p>:
      <ul className="rk-list">{data.map(item=><DataRow key={item.id} title={item.label??'Permintaan sebelumnya'} meta={status[item.status]}
        actions={item.status==='approved' && item.label?<Link className="rk-btn rk-primary" href={'/keluarga/'+item.spaceId}>Buka keluarga</Link>:
          item.status==='rejected'?<Link className="rk-btn rk-soft" href="/gabung">Ajukan lagi</Link>:undefined}/>)}</ul>}
    </Panel>
    <div className="rk-actions"><Link className="rk-btn rk-soft" href="/ruang">Pilih ruang</Link>
      <Link className="rk-btn rk-quiet" href="/gabung">Pindai QR</Link></div>
  </>
}
export default function Page() {
  return <Protected also={['/gabung/status']}>{profile=><AppShell profile={profile}><Status/></AppShell>}</Protected>
}
