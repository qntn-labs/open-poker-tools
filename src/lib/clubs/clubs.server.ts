import { randomBytes } from 'node:crypto'
import { and, asc, count, desc, eq, inArray, ne } from 'drizzle-orm'
import type { Db, Tx } from '#/db'
import {
  clubGuests,
  clubMembers,
  clubRequests,
  clubs,
  locations,
  results,
  seasons,
  tournamentPlayers,
  tournaments,
  user,
} from '#/db/schema'
import { DELETED_PLAYER } from '#/lib/account/delete-account.server'
import { usernameKey } from '#/lib/auth/schemas'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'
import { assertMayUsePlace } from '#/lib/library/library.server'
import {
  findUser,
  openTo,
  withPlayerCounts,
} from '#/lib/tournaments/manage.server'
import { linkGuests } from '#/lib/tournaments/people.server'
import { calculateLeaderboard } from './leaderboard'
import { isInPeriod, listPeriods, pickPeriod } from './periods'
import { DEFAULT_SCORING, describeScoring } from './scoring'
import type { Scoring } from './scoring'
import type { ClubRole } from './roles'
import type { ClubValues } from './schemas'

const missing = () => new AppError('Club not found', 'missing')
const createInviteCode = () => randomBytes(12).toString('base64url')

/** A private club opens for its members, and for whoever has the invite link. */
async function loadVisible(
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

async function lockClub(tx: Tx, id: string) {
  await tx
    .select({ id: clubs.id })
    .from(clubs)
    .where(eq(clubs.id, id))
    .for('update')
}

async function lockManaged(tx: Tx, viewer: Viewer, id: string) {
  await lockClub(tx, id)
  const { club, manage } = await loadVisible(tx, viewer, id)
  if (!manage) throw new AppError('Only an organizer can do this', 'forbidden')
  return club
}

/** What everyone did in these games, newest first. */
async function loadResults(db: Db, games: Array<{ id: string }>) {
  if (games.length === 0) return []
  const rows = await db
    .select({
      tournamentId: results.tournamentId,
      place: results.place,
      knockouts: results.knockouts,
      prizeCents: results.prizeCents,
      bountyCents: results.bountyCents,
      userId: tournamentPlayers.userId,
      guestName: tournamentPlayers.guestName,
      username: user.displayUsername,
      image: user.image,
    })
    .from(results)
    .innerJoin(tournamentPlayers, eq(tournamentPlayers.id, results.playerId))
    .leftJoin(user, eq(user.id, tournamentPlayers.userId))
    .where(
      inArray(
        results.tournamentId,
        games.map((game) => game.id),
      ),
    )
    .orderBy(desc(results.updatedAt))
  return rows.map(({ prizeCents, bountyCents, ...row }) => ({
    ...row,
    // A guest who gives the same name every week is the same person.
    personKey: row.userId ?? `guest:${usernameKey(row.guestName ?? '')}`,
    name: row.guestName ?? row.username ?? 'Player',
    wonCents: prizeCents + bountyCents,
  }))
}

function rank(
  rows: Awaited<ReturnType<typeof loadResults>>,
  games: Array<{ id: string; currency: string }>,
  scoring: Scoring = DEFAULT_SCORING,
) {
  if (games.length === 0) return null
  const ids = new Set(games.map((game) => game.id))
  const currencies = new Set(games.map((game) => game.currency))
  return {
    games: games.length,
    rows: calculateLeaderboard(
      rows.filter((row) => ids.has(row.tournamentId)),
      scoring,
    ).filter((row) => row.key !== `guest:${DELETED_PLAYER.toLowerCase()}`),
    // Amounts in different currencies cannot be added up.
    currency: currencies.size === 1 ? games[0]?.currency : undefined,
    rules: describeScoring(scoring),
  }
}

const memberOf = (viewer: Viewer) =>
  and(eq(clubMembers.clubId, clubs.id), eq(clubMembers.userId, viewer.id))

const person = {
  userId: user.id,
  name: user.name,
  username: user.displayUsername,
  image: user.image,
}
const named = <T extends { username: string | null }>({
  username,
  ...rest
}: T & { name: string }) => ({ ...rest, name: username ?? rest.name })

export async function getClubPage(
  db: Db,
  viewer: Viewer | null,
  id: string,
  options: { invite?: string; period?: string } = {},
) {
  const found = await loadVisible(db, viewer, id, options.invite)
  const { club, role, manage, blocked, waiting } = found
  const inside = role !== null || manage
  const [members, requests, guests, allSeasons, games, [place], [total]] =
    await Promise.all([
      // Names are for the people in the club.
      inside
        ? db
            .select({ ...person, role: clubMembers.role })
            .from(clubMembers)
            .innerJoin(user, eq(user.id, clubMembers.userId))
            .where(eq(clubMembers.clubId, id))
            .orderBy(asc(clubMembers.role), asc(clubMembers.createdAt))
        : [],
      manage
        ? db
            .select({ ...person, blocked: clubRequests.blocked })
            .from(clubRequests)
            .innerJoin(user, eq(user.id, clubRequests.userId))
            .where(eq(clubRequests.clubId, id))
            .orderBy(asc(clubRequests.createdAt))
        : [],
      manage
        ? db
            .select({ id: clubGuests.id, name: clubGuests.name })
            .from(clubGuests)
            .where(eq(clubGuests.clubId, id))
            .orderBy(asc(clubGuests.name))
        : [],
      db
        .select({
          id: seasons.id,
          name: seasons.name,
          scoring: seasons.scoring,
          endedAt: seasons.endedAt,
        })
        .from(seasons)
        .where(eq(seasons.clubId, id))
        .orderBy(desc(seasons.createdAt)),
      db
        .select({
          id: tournaments.id,
          name: tournaments.name,
          status: tournaments.status,
          visibility: tournaments.visibility,
          startsAt: tournaments.startsAt,
          timeZone: tournaments.timeZone,
          seasonId: tournaments.seasonId,
          currency: tournaments.currency,
          buyInCents: tournaments.buyInCents,
          maxPlayers: tournaments.maxPlayers,
          city: locations.city,
          place: locations.name,
        })
        .from(tournaments)
        .leftJoin(locations, eq(locations.id, tournaments.locationId))
        .where(
          and(
            eq(tournaments.clubId, id),
            manage ? undefined : openTo(db, viewer, role !== null),
          ),
        )
        .orderBy(desc(tournaments.startsAt)),
      club.locationId
        ? db
            .select({ name: locations.name, city: locations.city })
            .from(locations)
            .where(eq(locations.id, club.locationId))
        : [],
      db
        .select({ members: count() })
        .from(clubMembers)
        .where(eq(clubMembers.clubId, id)),
    ])
  const { discordWebhookUrl, inviteCode, ...details } = club
  const finished = games.filter((game) => game.status === 'finished')
  const periods = listPeriods(allSeasons, finished)
  const period = pickPeriod(periods, options.period)
  const played = finished.filter((game) => isInPeriod(game, period))
  // Everyone sees the same ranking, so a game that some members cannot see does
  // not count in it.
  const counting = finished.filter((game) => game.visibility !== 'private')
  const rows = inside ? await loadResults(db, counting) : []
  const boardOf = (key: string) =>
    rank(
      rows,
      counting.filter((game) => isInPeriod(game, { key })),
      allSeasons.find((season) => season.id === key)?.scoring,
    )
  const counts = await withPlayerCounts(db, [
    ...games.filter((game) => game.status !== 'finished').toReversed(),
    ...played,
  ])
  return {
    club: details,
    discordWebhookUrl: manage ? discordWebhookUrl : null,
    /** An open club needs no code: its address is enough. */
    inviteCode: manage && club.visibility === 'private' ? inviteCode : null,
    location: place ?? null,
    role,
    waiting,
    can: { manage, join: !role && !waiting && !blocked },
    memberCount: total?.members ?? 0,
    members: inside ? members.map((row) => named(row)) : null,
    requests: requests.filter((row) => !row.blocked).map((row) => named(row)),
    blocked: requests.filter((row) => row.blocked).map((row) => named(row)),
    guests,
    seasons: allSeasons,
    periods,
    period,
    leaderboard: inside ? boardOf(period.key) : null,
    /** More than one when they are equal in everything. */
    champions: inside
      ? allSeasons.flatMap(({ id: key, name, endedAt }) => {
          const first = boardOf(key)?.rows.filter((row) => row.rank === 1)
          return endedAt && first?.length
            ? [{ id: key, season: name, names: first.map((row) => row.name) }]
            : []
        })
      : [],
    games: counts.filter((game) => game.status !== 'finished'),
    played: counts.filter((game) => game.status === 'finished'),
  }
}

/** One person in the rankings of a club, by the key they have there. */
export async function getClubPlayer(
  db: Db,
  viewer: Viewer,
  id: string,
  key: string,
) {
  const { club, role, manage } = await loadVisible(db, viewer, id)
  const [allSeasons, games] =
    role || manage
      ? await Promise.all([
          db
            .select()
            .from(seasons)
            .where(eq(seasons.clubId, id))
            .orderBy(desc(seasons.createdAt)),
          db
            .select({
              id: tournaments.id,
              name: tournaments.name,
              startsAt: tournaments.startsAt,
              timeZone: tournaments.timeZone,
              seasonId: tournaments.seasonId,
              currency: tournaments.currency,
            })
            .from(tournaments)
            .where(
              and(
                eq(tournaments.clubId, id),
                eq(tournaments.status, 'finished'),
                ne(tournaments.visibility, 'private'),
              ),
            )
            .orderBy(desc(tournaments.startsAt)),
        ])
      : [[], []]
  const rows = await loadResults(db, games)
  const mine = rows.filter((row) => row.personKey === key)
  const rankings = listPeriods(allSeasons, games).flatMap((period) => {
    const board = rank(
      rows,
      games.filter((game) => isInPeriod(game, period)),
      allSeasons.find((season) => season.id === period.key)?.scoring,
    )
    const row = board?.rows.find((one) => one.key === key)
    return board && row
      ? [{ ...row, ...period, players: board.rows.length }]
      : []
  })
  const totals = rankings.find((row) => row.key === 'all')
  if (!totals) throw new AppError('Player not found', 'missing')
  return {
    club: { id, name: club.name },
    name: totals.name,
    totals,
    rankings,
    games: games.flatMap(({ name, startsAt, currency, ...game }) => {
      const result = mine.find((row) => row.tournamentId === game.id)
      if (!result) return []
      const field = rows.filter((row) => row.tournamentId === game.id)
      const { place, wonCents } = result
      const players = field.length
      return [
        { id: game.id, name, startsAt, currency, place, players, wonCents },
      ]
    }),
  }
}

export type ClubPage = Awaited<ReturnType<typeof getClubPage>>

/** The clubs the viewer is in. There is no list of all clubs. */
export function listClubs(db: Db, viewer: Viewer) {
  return db
    .select({
      id: clubs.id,
      name: clubs.name,
      description: clubs.description,
      role: clubMembers.role,
    })
    .from(clubs)
    .innerJoin(clubMembers, memberOf(viewer))
    .orderBy(asc(clubs.name))
}

/** Clubs the viewer may add a game to, with their seasons, newest first. */
export async function listManagedClubs(db: Db, viewer: Viewer) {
  const rows = await db
    .select({
      id: clubs.id,
      name: clubs.name,
      visibility: clubs.visibility,
      locationId: clubs.locationId,
      locationName: locations.name,
    })
    .from(clubs)
    .innerJoin(
      clubMembers,
      and(memberOf(viewer), eq(clubMembers.role, 'organizer')),
    )
    .leftJoin(locations, eq(locations.id, clubs.locationId))
    .orderBy(asc(clubs.name))
  const all =
    rows.length > 0
      ? await db
          .select({
            id: seasons.id,
            name: seasons.name,
            clubId: seasons.clubId,
            endedAt: seasons.endedAt,
          })
          .from(seasons)
          .where(
            inArray(
              seasons.clubId,
              rows.map((row) => row.id),
            ),
          )
          .orderBy(desc(seasons.createdAt))
      : []
  return rows.map((row) => ({
    ...row,
    seasons: all.filter((season) => season.clubId === row.id),
  }))
}

/** Where a link to a season or an old series leads. */
export async function findSeasonClub(
  db: Db,
  viewer: Viewer | null,
  seasonId: string,
) {
  const [season] = await db
    .select({ clubId: seasons.clubId })
    .from(seasons)
    .where(eq(seasons.id, seasonId))
  if (!season) throw missing()
  await loadVisible(db, viewer, season.clubId)
  return season
}

export function createClub(db: Db, viewer: Viewer, values: ClubValues) {
  return db.transaction(async (tx) => {
    if (values.locationId) {
      await assertMayUsePlace(tx, viewer, values.locationId)
    }
    const [created] = await tx
      .insert(clubs)
      .values({ ...values, inviteCode: createInviteCode() })
      .returning({ id: clubs.id })
    if (!created) throw new Error('Insert returned no club')
    await tx
      .insert(clubMembers)
      .values({ clubId: created.id, userId: viewer.id, role: 'organizer' })
    return created
  })
}

export function updateClub(
  db: Db,
  viewer: Viewer,
  id: string,
  values: ClubValues,
) {
  return db.transaction(async (tx) => {
    const current = await lockManaged(tx, viewer, id)
    if (values.locationId && values.locationId !== current.locationId) {
      await assertMayUsePlace(tx, viewer, values.locationId)
    }
    await tx.update(clubs).set(values).where(eq(clubs.id, id))
  })
}

/** Its games stay, for the people who organize or played them. */
export function deleteClub(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    // Without a club there are no members to show these to.
    await tx
      .update(tournaments)
      .set({ visibility: 'private' })
      .where(
        and(eq(tournaments.clubId, id), eq(tournaments.visibility, 'members')),
      )
    await tx.delete(clubs).where(eq(clubs.id, id))
  })
}

/** The old invite link of a private club stops working. */
export function resetInvite(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    await tx
      .update(clubs)
      .set({ inviteCode: createInviteCode() })
      .where(eq(clubs.id, id))
  })
}

async function addMember(tx: Tx, clubId: string, userId: string) {
  await tx
    .delete(clubRequests)
    .where(
      and(eq(clubRequests.clubId, clubId), eq(clubRequests.userId, userId)),
    )
  const added = await tx
    .insert(clubMembers)
    .values({ clubId, userId })
    .onConflictDoNothing()
    .returning({ userId: clubMembers.userId })
  return added.length > 0
}

export function joinClub(
  db: Db,
  viewer: Viewer,
  id: string,
  invite?: string,
): Promise<'joined' | 'asked'> {
  return db.transaction(async (tx) => {
    await lockClub(tx, id)
    const found = await loadVisible(tx, viewer, id, invite)
    if (found.role) throw new AppError('You are already in this club')
    if (found.blocked) throw new AppError('You cannot join this club')
    if (!found.club.approval) {
      await addMember(tx, id, viewer.id)
      return 'joined'
    }
    await tx
      .insert(clubRequests)
      .values({ clubId: id, userId: viewer.id })
      .onConflictDoNothing()
    return 'asked'
  })
}

export function answerRequest(
  db: Db,
  viewer: Viewer,
  id: string,
  userId: string,
  answer: 'accept' | 'remove' | 'block',
) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    const own = and(
      eq(clubRequests.clubId, id),
      eq(clubRequests.userId, userId),
    )
    const [request] = await tx.select().from(clubRequests).where(own)
    if (!request) throw new AppError('This was answered in the meantime')
    if (answer === 'accept') await addMember(tx, id, userId)
    else if (answer === 'remove') await tx.delete(clubRequests).where(own)
    else await tx.update(clubRequests).set({ blocked: true }).where(own)
  })
}

/** Only while it waits: nobody can lift their own block. */
export async function withdrawRequest(db: Db, viewer: Viewer, id: string) {
  await db
    .delete(clubRequests)
    .where(
      and(
        eq(clubRequests.clubId, id),
        eq(clubRequests.userId, viewer.id),
        eq(clubRequests.blocked, false),
      ),
    )
}

/** Also lets in someone who was blocked, or who is still waiting. */
export function addClubMember(
  db: Db,
  viewer: Viewer,
  id: string,
  username: string,
) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    const { id: userId } = await findUser(tx, username)
    if (!(await addMember(tx, id, userId))) {
      throw new AppError(`${username} is already in it`)
    }
    return { userId }
  })
}

async function assertAnotherOrganizer(tx: Tx, id: string, userId: string) {
  const organizers = await tx
    .select({ userId: clubMembers.userId })
    .from(clubMembers)
    .where(and(eq(clubMembers.clubId, id), eq(clubMembers.role, 'organizer')))
  if (!organizers.some((organizer) => organizer.userId !== userId)) {
    throw new AppError('A club needs at least one organizer')
  }
}

export function setClubRole(
  db: Db,
  viewer: Viewer,
  id: string,
  userId: string,
  role: ClubRole,
) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    if (role !== 'organizer') await assertAnotherOrganizer(tx, id, userId)
    await tx
      .update(clubMembers)
      .set({ role })
      .where(and(eq(clubMembers.clubId, id), eq(clubMembers.userId, userId)))
  })
}

/** Leaves a club, or removes someone else from one you organize. */
export function removeClubMember(
  db: Db,
  viewer: Viewer,
  id: string,
  userId: string,
  block = false,
) {
  return db.transaction(async (tx) => {
    if (userId === viewer.id) {
      await lockClub(tx, id)
      await loadVisible(tx, viewer, id)
      if (block) throw new AppError('You cannot block yourself')
    } else await lockManaged(tx, viewer, id)
    await assertAnotherOrganizer(tx, id, userId)
    const removed = await tx
      .delete(clubMembers)
      .where(and(eq(clubMembers.clubId, id), eq(clubMembers.userId, userId)))
      .returning({ userId: clubMembers.userId })
    if (block && removed.length > 0) {
      await tx
        .insert(clubRequests)
        .values({ clubId: id, userId, blocked: true })
    }
  })
}

export function addClubGuest(db: Db, viewer: Viewer, id: string, name: string) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    const added = await tx
      .insert(clubGuests)
      .values({ clubId: id, name, key: usernameKey(name) })
      .onConflictDoNothing()
      .returning({ id: clubGuests.id })
    if (added.length === 0) throw new AppError(`${name} is already in it`)
  })
}

async function lockGuest(tx: Tx, viewer: Viewer, guestId: string) {
  const [guest] = await tx
    .select()
    .from(clubGuests)
    .where(eq(clubGuests.id, guestId))
  if (!guest) throw missing()
  await lockManaged(tx, viewer, guest.clubId)
  return guest
}

/** The games they played keep their name. */
export function removeClubGuest(db: Db, viewer: Viewer, guestId: string) {
  return db.transaction(async (tx) => {
    await lockGuest(tx, viewer, guestId)
    await tx.delete(clubGuests).where(eq(clubGuests.id, guestId))
  })
}

/**
 * The guest has an account now: it becomes a member, and gets the results of
 * every game of this club that they played under that name.
 */
export function linkClubGuest(
  db: Db,
  viewer: Viewer,
  guestId: string,
  username: string,
) {
  return db.transaction(async (tx) => {
    const guest = await lockGuest(tx, viewer, guestId)
    const { id: userId } = await findUser(tx, username)
    const played = await tx
      .select({ id: tournamentPlayers.id, name: tournamentPlayers.guestName })
      .from(tournamentPlayers)
      .innerJoin(
        tournaments,
        eq(tournaments.id, tournamentPlayers.tournamentId),
      )
      .where(eq(tournaments.clubId, guest.clubId))
    const games = await linkGuests(
      tx,
      viewer,
      played.flatMap(({ id, name }) =>
        name !== null && usernameKey(name) === guest.key ? [id] : [],
      ),
      userId,
    )
    await addMember(tx, guest.clubId, userId)
    await tx.delete(clubGuests).where(eq(clubGuests.id, guestId))
    return { userId, games }
  })
}

async function lockSeason(tx: Tx, viewer: Viewer, id: string) {
  const [season] = await tx.select().from(seasons).where(eq(seasons.id, id))
  if (!season) throw missing()
  await lockManaged(tx, viewer, season.clubId)
  return season
}

export function createSeason(
  db: Db,
  viewer: Viewer,
  clubId: string,
  values: { name: string },
) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, clubId)
    // Most clubs keep their rules from one season to the next.
    const [latest] = await tx
      .select({ scoring: seasons.scoring })
      .from(seasons)
      .where(eq(seasons.clubId, clubId))
      .orderBy(desc(seasons.createdAt))
      .limit(1)
    const [created] = await tx
      .insert(seasons)
      .values({ ...values, clubId, scoring: latest?.scoring })
      .returning({ id: seasons.id })
    if (!created) throw new Error('Insert returned no season')
    return created
  })
}

export function updateSeason(
  db: Db,
  viewer: Viewer,
  id: string,
  values: { name: string; scoring: Scoring },
) {
  return db.transaction(async (tx) => {
    await lockSeason(tx, viewer, id)
    await tx.update(seasons).set(values).where(eq(seasons.id, id))
  })
}

/** Ending names the champion. Starting again takes the title back. */
export function endSeason(db: Db, viewer: Viewer, id: string, ended: boolean) {
  return db.transaction(async (tx) => {
    await lockSeason(tx, viewer, id)
    await tx
      .update(seasons)
      .set({ endedAt: ended ? new Date() : null })
      .where(eq(seasons.id, id))
  })
}

/** Its games stay in the club. */
export function deleteSeason(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    await lockSeason(tx, viewer, id)
    await tx.delete(seasons).where(eq(seasons.id, id))
  })
}

/**
 * Brings a season with its games to another club of the same organizer, for
 * instance to join what used to be two series. The members come along, or they
 * would lose sight of games they played.
 */
export function moveSeason(
  db: Db,
  viewer: Viewer,
  id: string,
  toClubId: string,
) {
  return db.transaction(async (tx) => {
    // Always in the same order, so two moves cannot block each other.
    const [season] = await tx.select().from(seasons).where(eq(seasons.id, id))
    if (!season) throw missing()
    if (season.clubId === toClubId) throw new AppError('It is in this club')
    for (const clubId of [season.clubId, toClubId].toSorted()) {
      await lockManaged(tx, viewer, clubId)
    }
    await tx
      .select({ id: tournaments.id })
      .from(tournaments)
      .where(eq(tournaments.seasonId, id))
      .orderBy(asc(tournaments.id))
      .for('update')
    const [members, known] = await Promise.all([
      tx
        .select({ userId: clubMembers.userId })
        .from(clubMembers)
        .where(eq(clubMembers.clubId, season.clubId)),
      tx
        .select({ userId: clubRequests.userId })
        .from(clubRequests)
        .where(
          and(
            eq(clubRequests.clubId, toClubId),
            eq(clubRequests.blocked, true),
          ),
        ),
    ])
    const blocked = new Set(known.map((row) => row.userId))
    for (const { userId } of members) {
      if (!blocked.has(userId)) await addMember(tx, toClubId, userId)
    }
    await tx.update(seasons).set({ clubId: toClubId }).where(eq(seasons.id, id))
    await tx
      .update(tournaments)
      .set({ clubId: toClubId })
      .where(eq(tournaments.seasonId, id))
  })
}
