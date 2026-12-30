import { ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common'
import type { DataSource, EntityManager } from 'typeorm'

// These records must come from trusted, fresh lookups, never from an HTTP DTO.
export interface SessionState {
  sessionId: string
  accountId: string
  profileId: string
  expiresAt: Date
  revokedAt: Date | null
  accountDisabledAt: Date | null
  profileDeletedAt: Date | null
  profileStatus: 'active' | 'memorial' | 'closed'
}

export function requireSession(state: SessionState | null): SessionState {
  if (!state?.sessionId || !state.accountId || !state.profileId || !(state.expiresAt instanceof Date) ||
    !(state.expiresAt.getTime() > Date.now()) ||
    state.revokedAt !== null || state.accountDisabledAt !== null ||
    state.profileDeletedAt !== null || state.profileStatus !== 'active') {
    throw new UnauthorizedException()
  }
  return state
}

export interface ScopedId { spaceId: string, id: string }
export interface Membership extends ScopedId {
  profileId: string
  leftAt: Date | null
  role: 'owner' | 'admin' | 'member'
}
export interface SpaceState {
  id: string
  kind: 'personal' | 'core' | 'extended'
  personalOwner: string | null
  archivedAt: Date | null
  member: Membership | null
}
export interface SpaceContext {
  profileId: string
  spaceId: string
  kind: SpaceState['kind']
  memberId: string
  role: Membership['role']
}

export function requireSpace(session: SessionState, spaceId: string, space: SpaceState | null): SpaceContext {
  const { profileId } = requireSession(session)
  const member = space?.member
  if (!spaceId || !space || space.id !== spaceId || space.archivedAt !== null ||
    !['personal','core','extended'].includes(space.kind) ||
    (space.kind === 'personal' && space.personalOwner !== profileId) ||
    !member?.id || member.spaceId !== spaceId || member.profileId !== profileId || member.leftAt !== null) {
    throw new NotFoundException()
  }
  return { profileId, spaceId, kind:space.kind, memberId:member.id, role:member.role }
}

export interface GuardianLink {
  spaceId: string
  guardianId: string
  childId: string
  verifiedAt: Date | null
  endedAt: Date | null
}

export function isGuardian(scope: SpaceContext, child: Membership, link: GuardianLink | null): boolean {
  return scope.kind !== 'personal' && child.spaceId === scope.spaceId && child.leftAt === null &&
    scope.memberId !== child.id && link?.spaceId === scope.spaceId && link.guardianId === scope.memberId &&
    link.childId === child.id && link.verifiedAt instanceof Date && link.verifiedAt.getTime() <= Date.now() &&
    link.endedAt === null
}

// The repository must bind BOTH fields in the query. Check its output again before disclosure.
export async function requireObject<T extends ScopedId, A extends string>(
  scope: SpaceContext,
  id: string,
  action: A,
  load: (key: ScopedId) => Promise<T | null>,
  permissions: (actor: SpaceContext, object: T) => readonly A[] | null
): Promise<T> {
  const object = await load({spaceId:scope.spaceId, id})
  if (!object || object.spaceId !== scope.spaceId || object.id !== id) throw new NotFoundException()
  const actions = permissions(scope, object)
  if (!actions) throw new NotFoundException()
  if (!actions.includes(action)) throw new ForbiddenException()
  return object
}

// Binding is server-side cursor state. Call requireSpace again on every page.
export function requireCursor(scope: SpaceContext, binding: Pick<SpaceContext, 'spaceId'|'memberId'|'profileId'>) {
  if (binding.profileId !== scope.profileId || binding.spaceId !== scope.spaceId ||
    binding.memberId !== scope.memberId) throw new NotFoundException()
}

export function withSpaceTransaction<T>(
  db: DataSource, scope: SpaceContext, operation: (manager: EntityManager) => Promise<T>
): Promise<T> {
  return db.transaction(async manager => {
    await manager.query(
      "SELECT set_config('rk.profile_id', $1, true), set_config('rk.space_id', $2, true)",
      [scope.profileId, scope.spaceId]
    )
    return operation(manager)
  })
}
