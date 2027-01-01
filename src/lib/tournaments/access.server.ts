import { and, eq, sql } from 'drizzle-orm'
import type { Db, Tx } from '#/db'
import {
  clubMembers,
  clubs,
  tournamentInvitations,
  tournamentOrganizers,
  tournamentPlayers,
  tournaments,
} from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'
import { canManage, canRun, canView } from './permissions'
import type { Relation } from './permissions'

export type Tournament = typeof tournaments.$inferSelect

async function getRelation(
  db: Db | Tx,
  viewer: Viewer | null,
  tournament: Pick<Tournament, 'id' | 'clubId'>,
): Promise<Relation> {
  if (!viewer) {
    return {
      signedIn: false,
      siteAdmin: false,
      organizer: false,
      floor: false,
      registered: false,
      invited: false,
      clubMember: false,
      vetted: false,
    }
  }
  const [organizer, player, invitation, member] = await Promise.all([
    db
      .select({ one: sql`1` })
      .from(tournamentOrganizers)
      .where(
        and(
          eq(tournamentOrganizers.tournamentId, tournament.id),
          eq(tournamentOrganizers.userId, viewer.id),
        ),
      ),
    db
      .select({ one: sql`1` })
      .from(tournamentPlayers)
      .where(
        and(
          eq(tournamentPlayers.tournamentId, tournament.id),
          eq(tournamentPlayers.userId, viewer.id),
        ),
      ),
    db
      .select({ one: sql`1` })
      .from(tournamentInvitations)
      .where(
        and(
          eq(tournamentInvitations.tournamentId, tournament.id),
          eq(tournamentInvitations.userId, viewer.id),
        ),
      ),
    tournament.clubId
      ? db
          .select({
            role: clubMembers.role,
            visibility: clubs.visibility,
            approval: clubs.approval,
          })
          .from(clubMembers)
          .innerJoin(clubs, eq(clubs.id, clubMembers.clubId))
          .where(
            and(
              eq(clubMembers.clubId, tournament.clubId),
              eq(clubMembers.userId, viewer.id),
            ),
          )
      : [],
  ])
  return {
    signedIn: true,
    siteAdmin: viewer.isAdmin,
    organizer: organizer.length > 0 || member[0]?.role === 'organizer',
    registered: player.length > 0,
    invited: invitation.length > 0,
    floor: member[0]?.role === 'floor',
    clubMember: member.length > 0,
    vetted: member.some(
      ({ approval, visibility }) => approval || visibility === 'private',
    ),
  }
}

// A private tournament must not reveal that it exists, so a viewer who may not
// see it gets the same answer as for a wrong link.
const missing = () => new AppError('Game not found', 'missing')

export async function loadVisible(
  db: Db | Tx,
  viewer: Viewer | null,
  id: string,
) {
  const [tournament] = await db
    .select()
    .from(tournaments)
    .where(eq(tournaments.id, id))
  if (!tournament) throw missing()
  const relation = await getRelation(db, viewer, tournament)
  if (!canView(tournament.visibility, relation)) throw missing()
  return { tournament, relation }
}

function assertManaged({
  tournament,
  relation,
}: Awaited<ReturnType<typeof loadVisible>>) {
  if (!canManage(relation)) {
    throw new AppError('Only an organizer can do this', 'forbidden')
  }
  return tournament
}

function assertRun({
  tournament,
  relation,
}: Awaited<ReturnType<typeof loadVisible>>) {
  if (!canRun(relation)) {
    throw new AppError('Only an organizer can do this', 'forbidden')
  }
  return tournament
}

/** For what only an organizer may read. */
export async function loadManaged(db: Db, viewer: Viewer, id: string) {
  return assertManaged(await loadVisible(db, viewer, id))
}

/** For what the people who run the game may read. */
export async function loadRun(db: Db, viewer: Viewer, id: string) {
  return assertRun(await loadVisible(db, viewer, id))
}

/**
 * Locks the tournament until the transaction ends. Every change to a
 * tournament or its players goes through here or `lockManaged`, so two people
 * tapping at once cannot both take the last seat or record the same player out.
 */
export async function lockVisible(tx: Tx, viewer: Viewer, id: string) {
  await tx
    .select({ id: tournaments.id })
    .from(tournaments)
    .where(eq(tournaments.id, id))
    .for('update')
  return loadVisible(tx, viewer, id)
}

export async function lockManaged(tx: Tx, viewer: Viewer, id: string) {
  return assertManaged(await lockVisible(tx, viewer, id))
}

/** For the play itself, which the floor of a club can handle too. */
export async function lockRun(tx: Tx, viewer: Viewer, id: string) {
  return assertRun(await lockVisible(tx, viewer, id))
}

/** Nothing about the play changes once a game is over or called off. */
export function assertOpen({ status }: Pick<Tournament, 'status'>) {
  if (status === 'finished') throw new AppError('This game is finished')
  if (status === 'canceled') throw new AppError('This game is canceled')
}

async function lockPlayer(
  lock: typeof lockManaged,
  tx: Tx,
  viewer: Viewer,
  playerId: string,
) {
  const [found] = await tx
    .select({ tournamentId: tournamentPlayers.tournamentId })
    .from(tournamentPlayers)
    .where(eq(tournamentPlayers.id, playerId))
  if (!found) throw missing()
  const tournament = await lock(tx, viewer, found.tournamentId)
  // Read again under the lock: the player may just have been removed.
  const [player] = await tx
    .select()
    .from(tournamentPlayers)
    .where(eq(tournamentPlayers.id, playerId))
  if (!player) throw new AppError('This player is no longer in the game')
  return { tournament, player }
}

/** `lockManaged`, starting from one of its players. */
export function lockManagedPlayer(tx: Tx, viewer: Viewer, playerId: string) {
  return lockPlayer(lockManaged, tx, viewer, playerId)
}

/** `lockRun`, starting from one of its players. */
export function lockRunPlayer(tx: Tx, viewer: Viewer, playerId: string) {
  return lockPlayer(lockRun, tx, viewer, playerId)
}
