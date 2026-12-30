'use client'

import { ChildPin } from '../../child-pin'
import { Protected } from '../../protected'
import { AppShell } from '../../shell'

export default function Page() {
  return <Protected also={['/akun/pin']}>{profile=><AppShell profile={profile} section="account"><ChildPin profile={profile}/></AppShell>}</Protected>
}
