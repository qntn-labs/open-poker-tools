import { randomInt } from 'node:crypto'
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNull,
  ne,
  or,
} from 'drizzle-orm'
import type { Db, Tx } from '#/db'
import {
  clubMembers,
  clubs,
  entries,
  locations,
  seasons,
  tournamentDeclines,
  tournamentInvitations,
  tournamentOrganizers,
  tournamentPlayers,
  tournaments,
  user,
} from '#/db/schema'
import { usernameKey } from '#/lib/auth/schemas'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'
import { assertMayUsePlace } from '#/lib/library/library.server'
import {
  assertOpen,
  lockManaged,
  lockRunPlayer,
  lockVisible,
} from './access.server'
import type { Tournament } from './access.server'
import { readClock } from './clock'
import { moveLevel } from './levels'
import { canDecline, canRegister, isSignUpOpen } from './permissions'
import type { TournamentValues } from './schemas'
import { clockState, lateRegOpen, loadField } from './view.server'

// Without 0/O, 1/I/L and U, so a code is easy to type on a TV remote.
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ'

function createDisplayCode() {
  return Array.from(
    { length: 8 },
    () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)],
  ).join('')
}

/** An organizer may only attach a club they run, and a place they may use. */
async function checkLinks(
  tx: Tx,
  viewer: Viewer,
  values: Pick<TournamentValues, 'clubId' | 'seasonId' | 'locationId'>,
  current?: Tournament,
) {
  if (values.clubId && values.clubId !== current?.clubId) {
    const [member] = await tx
      .select({ role: clubMembers.role })
      .from(clubMembers)
      .where(
        and(
          eq(clubMembers.clubId, values.clubId),
          eq(clubMembers.userId, viewer.id),
        ),
      )
    if (member?.role !== 'organizer' && !viewer.isAdmin) {
      throw new AppError('Only an organizer of the club can add to it')
    }
  }
  if (values.seasonId) {
    const [season] = await tx
      .select({ clubId: seasons.clubId })
      .from(seasons)
      .where(eq(seasons.id, values.seasonId))
    if (!season || season.clubId !== values.clubId) {
      throw new AppError('Choose a season of this club')
    }
  }
  if (values.locationId && values.locationId !== current?.locationId) {
    const [club] = values.clubId
      ? await tx
          .select({ locationId: clubs.locationId })
          .from(clubs)
          .where(eq(clubs.id, values.clubId))
      : []
    if (club?.locationId !== values.locationId) {
      await assertMayUsePlace(tx, viewer, values.locationId)
    }
  }
}

/** Opening sign-up is only news when people had to wait for it. */
function announcedAt({ signUpOpensAt }: TournamentValues) {
  return isSignUpOpen({ signUpOpensAt }) ? new Date() : null
}

export function createTournament(
  db: Db,
  viewer: Viewer,
  values: TournamentValues,
) {
  return db.transaction(async (tx) => {
    await checkLinks(tx, viewer, values)
    const [created] = await tx
      .insert(tournaments)
      .values({
        ...values,
        displayCode: createDisplayCode(),
        signUpAnnouncedAt: announcedAt(values),
      })
      .returning({ id: tournaments.id })
    if (!created) throw new Error('Insert returned no tournament')
    await tx
      .insert(tournamentOrganizers)
      .values({ tournamentId: created.id, userId: viewer.id })
    return created
  })
}

export function updateTournament(
  db: Db,
  viewer: Viewer,
  id: string,
  values: TournamentValues,
) {
  return db.transaction(async (tx) => {
    const current = await lockManaged(tx, viewer, id)
    if (current.status === 'canceled') assertOpen(current)
    await checkLinks(tx, viewer, values, current)

    if (current.status !== 'scheduled') {
      const fixed = [
        'currency',
        'buyInCents',
        'bountyType',
        'bountyCents',
        'startingStack',
      ] as const
      if (fixed.some((key) => values[key] !== current[key])) {
        throw new AppError(
          'The buy-in, bounty and starting stack cannot change once play starts',
        )
      }
    }
    if (current.status === 'finished') {
      // Results are final. Only how the tournament is presented can change.
      await tx
        .update(tournaments)
        .set({
          name: values.name,
          description: values.description,
          visibility: values.visibility,
          clubId: values.clubId,
          seasonId: values.seasonId,
          locationId: values.locationId,
        })
        .where(eq(tournaments.id, id))
      return { id, promoted: [], moved: false }
    }

    const { seated } = await loadField(tx, current)
    const highest = Math.max(0, ...seated.map(({ seat }) => seat))
    if (values.seatsPerTable < highest) {
      throw new AppError(
        `Someone sits in seat ${highest}. Keep at least ${highest} seats per table`,
      )
    }

    // Fix the clock at where it is now, so new level lengths only affect what
    // is still to come.
    const now = new Date()
    const reading = readClock(current.levels, clockState(current), now)
    const clock = {
      clockLevel: moveLevel(current.levels, values.levels, reading.level),
      clockElapsedMs: reading.elapsedMs,
      clockRunningSince: reading.running ? now : null,
    }
    const later = values.startsAt.getTime() !== current.startsAt.getTime()
    await tx
      .update(tournaments)
      .set({
        ...values,
        ...clock,
        ...(values.signUpOpensAt?.getTime() !==
          current.signUpOpensAt?.getTime() && {
          signUpAnnouncedAt: announcedAt(values),
        }),
        ...(later && { dayReminderAt: null, hourReminderAt: null }),
      })
      .where(eq(tournaments.id, id))
    return {
      id,
      /** Players have to hear about another time or place. */
      moved:
        current.status === 'scheduled' &&
        (later || values.locationId !== current.locationId),
      promoted: await promoteWaitlist(tx, {
        ...current,
        ...values,
        ...clock,
      }),
    }
  })
}

/** Calls off a game that has not started. Players keep their place in it. */
export function cancelTournament(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    const tournament = await lockManaged(tx, viewer, id)
    assertOpen(tournament)
    if (tournament.status === 'running') {
      throw new AppError('This game is being played. Finish it instead')
    }
    await tx
      .update(tournaments)
      .set({ status: 'canceled' })
      .where(eq(tournaments.id, id))
  })
}

export function restoreTournament(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    const tournament = await lockManaged(tx, viewer, id)
    if (tournament.status !== 'canceled') {
      throw new AppError('This game is not canceled')
    }
    await tx
      .update(tournaments)
      .set({ status: 'scheduled' })
      .where(eq(tournaments.id, id))
  })
}

export function deleteTournament(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    await tx.delete(tournaments).where(eq(tournaments.id, id))
  })
}

async function countRegistered(tx: Tx, tournamentId: string) {
  const [row] = await tx
    .select({ total: count() })
    .from(tournamentPlayers)
    .where(
      and(
        eq(tournamentPlayers.tournamentId, tournamentId),
        eq(tournamentPlayers.status, 'registered'),
      ),
    )
  return row?.total ?? 0
}

/**
 * Gives free places to whoever has waited longest, and returns the accounts
 * to tell about it.
 */
export async function promoteWaitlist(tx: Tx, tournament: Tournament) {
  const { id: tournamentId, maxPlayers, status } = tournament
  // Whoever still waits once sign-up closes can no longer buy in.
  if (status === 'finished' || status === 'canceled') return []
  if (status === 'running' && !lateRegOpen(tournament)) return []
  const free = maxPlayers
    ? maxPlayers - (await countRegistered(tx, tournamentId))
    : 1000
  if (free <= 0) return []
  const next = await tx
    .select({ id: tournamentPlayers.id, userId: tournamentPlayers.userId })
    .from(tournamentPlayers)
    .where(
      and(
        eq(tournamentPlayers.tournamentId, tournamentId),
        eq(tournamentPlayers.status, 'waitlisted'),
      ),
    )
    .orderBy(asc(tournamentPlayers.createdAt))
    .limit(free)
  if (next.length === 0) return []
  await tx
    .update(tournamentPlayers)
    .set({ status: 'registered' })
    .where(
      inArray(
        tournamentPlayers.id,
        next.map((player) => player.id),
      ),
    )
  return next.flatMap(({ userId }) => userId ?? [])
}

export async function addPlayer(
  tx: Tx,
  tournament: Tournament,
  who: { userId: string } | { guestName: string },
) {
  const full =
    tournament.maxPlayers !== null &&
    (await countRegistered(tx, tournament.id)) >= tournament.maxPlayers
  const [player] = await tx
    .insert(tournamentPlayers)
    .values({
      tournamentId: tournament.id,
      ...who,
      status: full ? 'waitlisted' : 'registered',
    })
    .onConflictDoNothing()
    .returning()
  if (!player) throw new AppError('This player is already in the game')
  if ('userId' in who) {
    await tx
      .delete(tournamentDeclines)
      .where(
        and(
          eq(tournamentDeclines.tournamentId, tournament.id),
          eq(tournamentDeclines.userId, who.userId),
        ),
      )
    await tx
      .delete(tournamentInvitations)
      .where(
        and(
          eq(tournamentInvitations.tournamentId, tournament.id),
          eq(tournamentInvitations.userId, who.userId),
        ),
      )
  }
  return player
}

async function removePlayer(
  tx: Tx,
  tournament: Tournament,
  player: { id: string },
) {
  const [entry] = await tx
    .select({ id: entries.id })
    .from(entries)
    .where(eq(entries.playerId, player.id))
    .limit(1)
  if (entry) {
    throw new AppError('This player has bought in. Undo the buy-in first')
  }
  await tx.delete(tournamentPlayers).where(eq(tournamentPlayers.id, player.id))
  return {
    id: tournament.id,
    promoted: await promoteWaitlist(tx, tournament),
  }
}

export function register(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    const { tournament, relation } = await lockVisible(tx, viewer, id)
    if (relation.registered) throw new AppError('You already joined this game')
    if (
      !canRegister(
        { ...tournament, lateRegOpen: lateRegOpen(tournament) },
        relation,
      )
    ) {
      throw new AppError(
        tournament.status === 'canceled'
          ? 'This game is canceled'
          : isSignUpOpen(tournament)
            ? 'It is too late to join this game'
            : 'Sign-up is not open yet',
      )
    }
    const player = await addPlayer(tx, tournament, { userId: viewer.id })
    return { status: player.status }
  })
}

export function unregister(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    const { tournament } = await lockVisible(tx, viewer, id)
    const [player] = await tx
      .select()
      .from(tournamentPlayers)
      .where(
        and(
          eq(tournamentPlayers.tournamentId, id),
          eq(tournamentPlayers.userId, viewer.id),
        ),
      )
    if (!player) throw new AppError('You did not join this game')
    return removePlayer(tx, tournament, player)
  })
}

export function removePlayerAsOrganizer(
  db: Db,
  viewer: Viewer,
  playerId: string,
) {
  return db.transaction(async (tx) => {
    const { tournament, player } = await lockRunPlayer(tx, viewer, playerId)
    return removePlayer(tx, tournament, player)
  })
}

/** Says that the viewer is not coming, and gives up their place if they had one. */
export function decline(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    const { tournament, relation } = await lockVisible(tx, viewer, id)
    if (!canDecline(tournament.status, relation)) {
      throw new AppError('This game does not need an answer')
    }
    const [player] = await tx
      .select()
      .from(tournamentPlayers)
      .where(
        and(
          eq(tournamentPlayers.tournamentId, id),
          eq(tournamentPlayers.userId, viewer.id),
        ),
      )
    const left = player
      ? await removePlayer(tx, tournament, player)
      : { id, promoted: [] }
    await tx
      .delete(tournamentInvitations)
      .where(
        and(
          eq(tournamentInvitations.tournamentId, id),
          eq(tournamentInvitations.userId, viewer.id),
        ),
      )
    // Without the invitation they could not take it back: it was their way in.
    if (relation.clubMember) {
      await tx
        .insert(tournamentDeclines)
        .values({ tournamentId: id, userId: viewer.id })
        .onConflictDoNothing()
    }
    return { ...left, wasIn: player !== undefined }
  })
}

export async function findUser(tx: Db | Tx, username: string) {
  const [found] = await tx
    .select({ id: user.id })
    .from(user)
    .where(eq(user.username, usernameKey(username)))
  if (!found) throw new AppError(`Nobody is called ${username}`)
  return found
}

export function invite(db: Db, viewer: Viewer, id: string, username: string) {
  return db.transaction(async (tx) => {
    const tournament = await lockManaged(tx, viewer, id)
    assertOpen(tournament)
    const invitee = await findUser(tx, username)
    const [already] = await tx
      .select({ id: tournamentPlayers.id })
      .from(tournamentPlayers)
      .where(
        and(
          eq(tournamentPlayers.tournamentId, id),
          eq(tournamentPlayers.userId, invitee.id),
        ),
      )
    if (already) throw new AppError(`${username} is already in this game`)
    const added = await tx
      .insert(tournamentInvitations)
      .values({
        tournamentId: id,
        userId: invitee.id,
        invitedById: viewer.id,
      })
      .onConflictDoNothing()
      .returning({ userId: tournamentInvitations.userId })
    if (added.length === 0) {
      throw new AppError(`${username} already has an invitation`)
    }
    return { userId: invitee.id }
  })
}

/** Declines your own invitation, or withdraws one you sent. */
export function removeInvitation(
  db: Db,
  viewer: Viewer,
  id: string,
  userId: string,
) {
  return db.transaction(async (tx) => {
    if (userId === viewer.id) await lockVisible(tx, viewer, id)
    else await lockManaged(tx, viewer, id)
    await tx
      .delete(tournamentInvitations)
      .where(
        and(
          eq(tournamentInvitations.tournamentId, id),
          eq(tournamentInvitations.userId, userId),
        ),
      )
  })
}

export function addOrganizer(
  db: Db,
  viewer: Viewer,
  id: string,
  username: string,
) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    const person = await findUser(tx, username)
    await tx
      .insert(tournamentOrganizers)
      .values({ tournamentId: id, userId: person.id })
      .onConflictDoNothing()
  })
}

export function removeOrganizer(
  db: Db,
  viewer: Viewer,
  id: string,
  userId: string,
) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    const others = await tx
      .select({ userId: tournamentOrganizers.userId })
      .from(tournamentOrganizers)
      .where(eq(tournamentOrganizers.tournamentId, id))
    if (!others.some((organizer) => organizer.userId !== userId)) {
      throw new AppError('A game needs at least one organizer')
    }
    await tx
      .delete(tournamentOrganizers)
      .where(
        and(
          eq(tournamentOrganizers.tournamentId, id),
          eq(tournamentOrganizers.userId, userId),
        ),
      )
  })
}

/** Organizes the tournament, or has a place in it. */
function takesPart(db: Db, viewer: Viewer) {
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
        .select({ id: tournamentPlayers.id })
        .from(tournamentPlayers)
        .where(
          and(
            eq(tournamentPlayers.tournamentId, tournaments.id),
            eq(tournamentPlayers.userId, viewer.id),
          ),
        ),
    ),
  )
}

/** The games of a club that the viewer sees. */
export function openTo(db: Db, viewer: Viewer | null, member: boolean) {
  const open = member
    ? ne(tournaments.visibility, 'private')
    : eq(tournaments.visibility, 'unlisted')
  if (!viewer) return open
  return or(
    open,
    takesPart(db, viewer),
    exists(
      db
        .select({ id: tournamentInvitations.userId })
        .from(tournamentInvitations)
        .where(
          and(
            eq(tournamentInvitations.tournamentId, tournaments.id),
            eq(tournamentInvitations.userId, viewer.id),
          ),
        ),
    ),
  )
}

const summary = {
  id: tournaments.id,
  name: tournaments.name,
  status: tournaments.status,
  visibility: tournaments.visibility,
  startsAt: tournaments.startsAt,
  currency: tournaments.currency,
  buyInCents: tournaments.buyInCents,
  maxPlayers: tournaments.maxPlayers,
  city: locations.city,
  place: locations.name,
}

export async function withPlayerCounts<T extends { id: string }>(
  db: Db,
  rows: T[],
) {
  if (rows.length === 0) return []
  const counts = await db
    .select({ id: tournamentPlayers.tournamentId, total: count() })
    .from(tournamentPlayers)
    .innerJoin(tournaments, eq(tournaments.id, tournamentPlayers.tournamentId))
    .where(
      and(
        inArray(
          tournamentPlayers.tournamentId,
          rows.map((row) => row.id),
        ),
        eq(tournamentPlayers.status, 'registered'),
        // Once a game is over, someone who never came did not play it.
        or(
          ne(tournaments.status, 'finished'),
          exists(
            db
              .select({ id: entries.id })
              .from(entries)
              .where(eq(entries.playerId, tournamentPlayers.id)),
          ),
        ),
      ),
    )
    .groupBy(tournamentPlayers.tournamentId)
  const byId = new Map(counts.map((row) => [row.id, row.total]))
  return rows.map((row) => ({ ...row, players: byId.get(row.id) ?? 0 }))
}

/** The games that are the viewer's business. There is no list of all games. */
export async function listTournaments(db: Db, viewer: Viewer) {
  const from = () =>
    db
      .select(summary)
      .from(tournaments)
      .leftJoin(locations, eq(locations.id, tournaments.locationId))

  // Yesterday's games stay listed until they are finished.
  const recent = new Date(Date.now() - 24 * 3_600_000)
  const mine = await from()
    .where(takesPart(db, viewer))
    .orderBy(desc(tournaments.startsAt))
    .limit(100)
  const invited = await from()
    .innerJoin(
      tournamentInvitations,
      and(
        eq(tournamentInvitations.tournamentId, tournaments.id),
        eq(tournamentInvitations.userId, viewer.id),
      ),
    )
    .where(inArray(tournaments.status, ['scheduled', 'running']))
    .orderBy(asc(tournaments.startsAt))

  const inClubs = await from()
    .innerJoin(
      clubMembers,
      and(
        eq(clubMembers.clubId, tournaments.clubId),
        eq(clubMembers.userId, viewer.id),
      ),
    )
    .leftJoin(
      tournamentDeclines,
      and(
        eq(tournamentDeclines.tournamentId, tournaments.id),
        eq(tournamentDeclines.userId, viewer.id),
      ),
    )
    .where(
      and(
        inArray(tournaments.status, ['scheduled', 'running']),
        gte(tournaments.startsAt, recent),
        or(eq(clubMembers.role, 'organizer'), openTo(db, viewer, true)),
        // They know about it, and are not coming.
        isNull(tournamentDeclines.userId),
      ),
    )
    .orderBy(asc(tournaments.startsAt))
    .limit(50)

  // Each game is listed once, where it means most to the viewer.
  const own = new Set([...mine, ...invited].map((row) => row.id))
  return {
    mine: await withPlayerCounts(db, mine),
    invited: await withPlayerCounts(db, invited),
    club: await withPlayerCounts(
      db,
      inClubs.filter((row) => !own.has(row.id)),
    ),
  }
}

export type TournamentSummary = Awaited<
  ReturnType<typeof listTournaments>
>['mine'][number]
