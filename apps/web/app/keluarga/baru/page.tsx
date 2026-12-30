'use client'

import { Protected } from '../../protected'
import { AppShell } from '../../shell'
import { useAction } from '../../family-tools'
import { FamilyForm } from '../../family-form'

export default function Create() {
  const {ask,busy,feedback}=useAction()
  return <Protected also={['/keluarga/baru']}>{profile=><AppShell profile={profile}>
    <header className="rk-pagehead"><h1>Buat keluarga</h1><p>Pilih nama dan lambang yang terasa akrab untuk kalian.</p></header>
    {feedback}<FamilyForm key={profile.activeSpace!.id} profile={profile} ask={ask} busy={busy}/>
  </AppShell>}</Protected>
}
