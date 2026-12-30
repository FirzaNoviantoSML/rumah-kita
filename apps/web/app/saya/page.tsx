'use client'

import { Protected } from '../protected'
import { RoomHome } from '../home'
import { AppShell } from '../shell'

export default function Mine() {
  return <Protected>{profile=><AppShell profile={profile}><RoomHome profile={profile}/></AppShell>}</Protected>
}
