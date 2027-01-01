import { and, eq } from 'drizzle-orm'
import type { Db, Tx } from '#/db'
import { clubMembers, clubRequests, clubs } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'
import type { ClubRole } from './roles'

export const missing = () => new AppError('Club not found', 'missing')

/** A private club opens for its members, and for whoever has the invite link. */
export async function loadVisible(
  db: Db | Tx,
  viewer: Viewer | null,
  id: string,
  invite?: string,
) {
  const [club] = await db.select().from(clubs).where(eq(clubs.id, id))
  if (!club) throw missing()
  const [[member], [request]] = viewer
    ? await Promise.all([
        db
          .select({ role: clubMembers.role })
          .from(clubMembers)
          .where(
            and(eq(clubMembers.clubId, id), eq(clubMembers.userId, viewer.id)),
          ),
        db
          .select({ blocked: clubRequests.blocked })
          .from(clubRequests)
          .where(
            and(
              eq(clubRequests.clubId, id),
              eq(clubRequests.userId, viewer.id),
            ),
          ),
      ])
    : [[], []]
  const role: ClubRole | null = member?.role ?? null
  const manage = role === 'organizer' || (viewer?.isAdmin ?? false)
  const blocked = request?.blocked ?? false
  const waiting = request?.blocked === false
  const invited = waiting || (invite === club.inviteCode && !blocked)
  if (club.visibility === 'private' && !role && !manage && !invited) {
    throw missing()
  }
  return { club, role, manage, blocked, waiting }
}

export async function lockClub(tx: Tx, id: string) {
  await tx
    .select({ id: clubs.id })
    .from(clubs)
    .where(eq(clubs.id, id))
    .for('update')
}
