import { and, desc, eq, exists, inArray, max, ne, or } from 'drizzle-orm'
import type { Db, Tx } from '#/db'
import {
  clubGuests,
  clubMembers,
  entries,
  tournamentInvitations,
  tournamentOrganizers,
  tournamentPlayers,
  tournaments,
  user,
} from '#/db/schema'
import { DELETED_PLAYER } from '#/lib/account/delete-account.server'
import { usernameKey } from '#/lib/auth/schemas'
import type { Viewer } from '#/lib/auth/viewer'
import type { ClubRole } from '#/lib/clubs/roles'
import { AppError } from '#/lib/errors'
import {
  assertOpen,
  loadManaged,
  loadRun,
  lockManagedPlayer,
  lockRun,
  lockVisible,
} from './access.server'
import type { Tournament } from './access.server'
import { addPlayer, findUser, promoteWaitlist } from './manage.server'
import { canManage } from './permissions'

/** The games a viewer organizes, themselves or through the club. */
export function organizedBy(
  db: Db | Tx,
  viewer: Viewer,
  roles: ClubRole[] = ['organizer'],
) {
  return or(
    exists(
      db
        .select({ id: tournamentOrganizers.userId })
        .from(tournamentOrganizers)
        .where(
          and(
            eq(tournamentOrganizers.tournamentId, tournaments.id),
            eq(tournamentOrganizers.userId, viewer.id),
          ),
        ),
    ),
    exists(
      db
        .select({ id: clubMembers.userId })
        .from(clubMembers)
        .where(
          and(
            eq(clubMembers.clubId, tournaments.clubId),
            eq(clubMembers.userId, viewer.id),
            inArray(clubMembers.role, roles),
          ),
        ),
    ),
  )
}

const account = {
  userId: user.id,
  name: user.name,
  username: user.displayUsername,
  image: user.image,
}

/**
 * Who an organizer may mean when they type a name: everyone who was in one of
 * their games, the last ones first, and the people of this club.
 */
export async function loadKnown(
  db: Db | Tx,
  viewer: Viewer,
  tournament: Pick<Tournament, 'id' | 'clubId'>,
) {
  const last = max(tournaments.startsAt)
  const before = await db
    .select({ ...account, guestName: tournamentPlayers.guestName })
    .from(tournamentPlayers)
    .innerJoin(tournaments, eq(tournaments.id, tournamentPlayers.tournamentId))
    .leftJoin(user, eq(user.id, tournamentPlayers.userId))
    .where(
      and(
        ne(tournaments.id, tournament.id),
        organizedBy(db, viewer, ['organizer', 'floor']),
      ),
    )
    .groupBy(user.id, tournamentPlayers.guestName)
    .orderBy(desc(last))
    .limit(300)
  const mine = db
    .select({ id: clubMembers.clubId })
    .from(clubMembers)
    .where(eq(clubMembers.userId, viewer.id))
  const [members, guests] = tournament.clubId
    ? await Promise.all([
        db
          .select(account)
          .from(clubMembers)
          .innerJoin(user, eq(user.id, clubMembers.userId))
          .where(
            and(
              eq(clubMembers.clubId, tournament.clubId),
              inArray(clubMembers.clubId, mine),
            ),
          ),
        db
          .select({ guestName: clubGuests.name })
          .from(clubGuests)
          .where(
            and(
              eq(clubGuests.clubId, tournament.clubId),
              inArray(clubGuests.clubId, mine),
            ),
          ),
      ])
    : [[], []]
  const people = [
    ...before,
    ...members.map((member) => ({ ...member, guestName: null })),
    ...guests.map(({ guestName }) => ({
      userId: null,
      name: null,
      username: null,
      image: null,
      guestName,
    })),
  ].flatMap(({ userId, name, username, image, guestName }) => {
    const shown = guestName ?? username ?? name
    return shown && shown !== DELETED_PLAYER
      ? [{ userId, name: shown, image }]
      : []
  })
  // A guest who has an account by now is offered once, with the account.
  const byName = new Map<string, (typeof people)[number]>()
  for (const person of people) {
    const key = usernameKey(person.name)
    if (!byName.get(key)?.userId) {
      if (!byName.has(key) || person.userId) byName.set(key, person)
    }
  }
  return [...byName.values()]
}

export async function listKnownPeople(db: Db, viewer: Viewer, id: string) {
  return loadKnown(db, viewer, await loadRun(db, viewer, id))
}

export type KnownPerson = Awaited<ReturnType<typeof listKnownPeople>>[number]

export function addGuest(db: Db, viewer: Viewer, id: string, name: string) {
  return db.transaction(async (tx) => {
    const tournament = await lockRun(tx, viewer, id)
    assertOpen(tournament)
    const present = await tx
      .select({
        guestName: tournamentPlayers.guestName,
        username: user.displayUsername,
      })
      .from(tournamentPlayers)
      .leftJoin(user, eq(user.id, tournamentPlayers.userId))
      .where(eq(tournamentPlayers.tournamentId, id))
    // The leaderboard of a club knows a guest by name only.
    if (
      present.some(
        (player) =>
          usernameKey(player.guestName ?? player.username ?? '') ===
          usernameKey(name),
      )
    ) {
      throw new AppError(
        `${name} is already in this game. Add a letter to tell them apart`,
      )
    }
    const player = await addPlayer(tx, tournament, { guestName: name })
    return { id: player.id, status: player.status }
  })
}

/** Puts someone the organizer already played with in the game. */
export function addKnownPlayer(
  db: Db,
  viewer: Viewer,
  id: string,
  userId: string,
) {
  return db.transaction(async (tx) => {
    const tournament = await lockRun(tx, viewer, id)
    assertOpen(tournament)
    const known = await loadKnown(tx, viewer, tournament)
    if (!known.some((person) => person.userId === userId)) {
      throw new AppError('Invite this person first')
    }
    const player = await addPlayer(tx, tournament, { userId })
    return { id: player.id, status: player.status }
  })
}

function assertGuest(player: { guestName: string | null }) {
  if (player.guestName === null) {
    throw new AppError('This player already has an account')
  }
  if (player.guestName === DELETED_PLAYER) {
    throw new AppError('This player deleted their account')
  }
  return player.guestName
}

/** The other games where the organizer typed the same name. */
export async function listGuestGames(db: Db, viewer: Viewer, playerId: string) {
  const [player] = await db
    .select()
    .from(tournamentPlayers)
    .where(eq(tournamentPlayers.id, playerId))
  if (!player) throw new AppError('Game not found', 'missing')
  await loadManaged(db, viewer, player.tournamentId)
  const key = usernameKey(assertGuest(player))
  const guests = await db
    .select({
      playerId: tournamentPlayers.id,
      guestName: tournamentPlayers.guestName,
      game: tournaments.name,
      startsAt: tournaments.startsAt,
    })
    .from(tournamentPlayers)
    .innerJoin(tournaments, eq(tournaments.id, tournamentPlayers.tournamentId))
    .where(
      and(
        ne(tournaments.id, player.tournamentId),
        organizedBy(db, viewer),
        ne(tournamentPlayers.guestName, DELETED_PLAYER),
      ),
    )
    .orderBy(desc(tournaments.startsAt))
  return guests.flatMap(({ guestName, ...row }) =>
    guestName !== null && usernameKey(guestName) === key ? [row] : [],
  )
}

/** Null when the account bought in itself, so it cannot be the guest too. */
async function attach(
  tx: Tx,
  tournament: Tournament,
  player: typeof tournamentPlayers.$inferSelect,
  userId: string,
) {
  const [own] = await tx
    .select()
    .from(tournamentPlayers)
    .where(
      and(
        eq(tournamentPlayers.tournamentId, tournament.id),
        eq(tournamentPlayers.userId, userId),
      ),
    )
  if (own) {
    const [entry] = await tx
      .select({ id: entries.id })
      .from(entries)
      .where(eq(entries.playerId, own.id))
      .limit(1)
    if (entry) return null
    await tx.delete(tournamentPlayers).where(eq(tournamentPlayers.id, own.id))
  }
  await tx
    .delete(tournamentInvitations)
    .where(
      and(
        eq(tournamentInvitations.tournamentId, tournament.id),
        eq(tournamentInvitations.userId, userId),
      ),
    )
  await tx
    .update(tournamentPlayers)
    .set({
      userId,
      guestName: null,
      status: own?.status === 'registered' ? 'registered' : player.status,
    })
    .where(eq(tournamentPlayers.id, player.id))
  return {
    id: tournament.id,
    promoted: own ? await promoteWaitlist(tx, tournament) : [],
  }
}

/**
 * Gives a guest's place, knockouts and results to an account, here and in the
 * `others` of their games. Someone who also joined with that account is in the
 * game once afterwards.
 */
export function linkGuest(
  db: Db,
  viewer: Viewer,
  playerId: string,
  username: string,
  others: readonly string[] = [],
) {
  return db.transaction(async (tx) => {
    const person = await findUser(tx, username)
    const rows = await tx
      .select({ id: tournamentPlayers.id })
      .from(tournamentPlayers)
      .where(inArray(tournamentPlayers.id, [playerId, ...others]))
      // Always in the same order, so two organizers cannot block each other.
      .orderBy(tournamentPlayers.tournamentId)
    const games = []
    const names = new Set<string>()
    for (const row of rows) {
      const { tournament, player } = await lockManagedPlayer(tx, viewer, row.id)
      names.add(usernameKey(assertGuest(player)))
      const linked = await attach(tx, tournament, player, person.id)
      if (linked) games.push(linked)
      else if (row.id === playerId) {
        throw new AppError(`${username} already bought in to this game`)
      }
    }
    if (!rows.some((row) => row.id === playerId)) {
      throw new AppError('Game not found', 'missing')
    }
    if (names.size > 1) throw new AppError('These guests have different names')
    return { userId: person.id, games }
  })
}

/**
 * Gives an account every one of these places, except in games where it bought
 * in itself.
 */
export async function linkGuests(
  tx: Tx,
  viewer: Viewer,
  playerIds: readonly string[],
  userId: string,
) {
  if (playerIds.length === 0) return []
  const rows = await tx
    .select({ id: tournamentPlayers.id })
    .from(tournamentPlayers)
    .where(inArray(tournamentPlayers.id, [...playerIds]))
    .orderBy(tournamentPlayers.tournamentId)
  const games = []
  for (const row of rows) {
    const { tournament, player } = await lockManagedPlayer(tx, viewer, row.id)
    const linked = await attach(tx, tournament, player, userId)
    if (linked) games.push(linked)
  }
  return games
}

/** Undoes a link. Also for the person, when the results are not theirs. */
export function unlinkPlayer(db: Db, viewer: Viewer, playerId: string) {
  return db.transaction(async (tx) => {
    const load = () =>
      tx
        .select({
          tournamentId: tournamentPlayers.tournamentId,
          userId: tournamentPlayers.userId,
          name: user.name,
          username: user.displayUsername,
        })
        .from(tournamentPlayers)
        .innerJoin(user, eq(user.id, tournamentPlayers.userId))
        .where(eq(tournamentPlayers.id, playerId))
    const [found] = await load()
    if (!found) throw new AppError('Game not found', 'missing')
    const { relation } = await lockVisible(tx, viewer, found.tournamentId)
    const [player] = await load()
    if (!player) throw new AppError('This player is a guest already')
    if (player.userId !== viewer.id && !canManage(relation)) {
      throw new AppError('Only an organizer can do this', 'forbidden')
    }
    const [entry] = await tx
      .select({ id: entries.id })
      .from(entries)
      .where(eq(entries.playerId, playerId))
      .limit(1)
    if (!entry) throw new AppError('This player can just leave the game')
    await tx
      .update(tournamentPlayers)
      .set({ userId: null, guestName: player.username ?? player.name })
      .where(eq(tournamentPlayers.id, playerId))
  })
}
