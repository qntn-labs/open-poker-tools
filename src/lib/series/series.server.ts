import { and, asc, desc, eq, inArray, or } from 'drizzle-orm'
import type { Db, Tx } from '#/db'
import {
  locations,
  results,
  series,
  seriesMembers,
  tournamentPlayers,
  tournaments,
  user,
} from '#/db/schema'
import { DELETED_PLAYER } from '#/lib/account/delete-account.server'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'
import {
  findUser,
  openToMember,
  withPlayerCounts,
} from '#/lib/tournaments/manage.server'
import { calculateLeaderboard } from './leaderboard'
import type { SeriesValues } from './schemas'

type Role = 'organizer' | 'player'

const missing = () => new AppError('Series not found', 'missing')

async function loadVisible(db: Db | Tx, viewer: Viewer | null, id: string) {
  const [found] = await db.select().from(series).where(eq(series.id, id))
  if (!found) throw missing()
  const [member] = viewer
    ? await db
        .select({ role: seriesMembers.role })
        .from(seriesMembers)
        .where(
          and(
            eq(seriesMembers.seriesId, id),
            eq(seriesMembers.userId, viewer.id),
          ),
        )
    : []
  const role: Role | null = member?.role ?? null
  const manage = role === 'organizer' || (viewer?.isAdmin ?? false)
  if (found.visibility === 'private' && !role && !manage) throw missing()
  return { series: found, role, manage }
}

async function lockManaged(tx: Tx, viewer: Viewer, id: string) {
  await tx
    .select({ id: series.id })
    .from(series)
    .where(eq(series.id, id))
    .for('update')
  const found = await loadVisible(tx, viewer, id)
  if (!found.manage) {
    throw new AppError('Only an organizer can do this', 'forbidden')
  }
  return found.series
}

/** `games` are the ones the viewer may see, so nothing else leaks out. */
async function loadLeaderboard(
  db: Db,
  games: Array<{ id: string; status: string; currency: string }>,
) {
  const finished = games.filter((game) => game.status === 'finished')
  if (finished.length === 0) return null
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
        finished.map((game) => game.id),
      ),
    )
    .orderBy(desc(results.updatedAt))
  const board = calculateLeaderboard(
    rows.map(({ prizeCents, bountyCents, ...row }) => ({
      ...row,
      // A guest who gives the same name every week is the same person.
      personKey: row.userId ?? `guest:${row.guestName?.trim().toLowerCase()}`,
      name: row.guestName ?? row.username ?? 'Player',
      wonCents: prizeCents + bountyCents,
    })),
  ).filter((row) => row.key !== `guest:${DELETED_PLAYER.toLowerCase()}`)
  const currencies = new Set(finished.map((game) => game.currency))
  return {
    games: finished.length,
    rows: board,
    // Amounts in different currencies cannot be added up.
    currency: currencies.size === 1 ? finished[0]?.currency : undefined,
  }
}

/**
 * Visitors see what is listed publicly. Anyone can join an open series, so its
 * private games stay hidden from members who were not invited to them.
 */
function gamesFor(
  db: Db,
  viewer: Viewer | null,
  { series: found, role, manage }: Awaited<ReturnType<typeof loadVisible>>,
) {
  if (manage || (role && found.visibility === 'private')) return undefined
  if (viewer && role) return openToMember(db, viewer)
  return eq(tournaments.visibility, 'public')
}

export async function getSeriesPage(db: Db, viewer: Viewer | null, id: string) {
  const { series: found, role, manage } = await loadVisible(db, viewer, id)
  const [members, games, [place]] = await Promise.all([
    viewer
      ? db
          .select({
            userId: user.id,
            name: user.name,
            username: user.displayUsername,
            image: user.image,
            role: seriesMembers.role,
          })
          .from(seriesMembers)
          .innerJoin(user, eq(user.id, seriesMembers.userId))
          .where(eq(seriesMembers.seriesId, id))
          .orderBy(asc(seriesMembers.role), asc(seriesMembers.createdAt))
      : null,
    db
      .select({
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
      })
      .from(tournaments)
      .leftJoin(locations, eq(locations.id, tournaments.locationId))
      .where(
        and(
          eq(tournaments.seriesId, id),
          gamesFor(db, viewer, { series: found, role, manage }),
        ),
      )
      .orderBy(desc(tournaments.startsAt)),
    found.locationId
      ? db
          .select({ name: locations.name, city: locations.city })
          .from(locations)
          .where(eq(locations.id, found.locationId))
      : [],
  ])
  const { discordWebhookUrl, ...details } = found
  return {
    series: details,
    discordWebhookUrl: manage ? discordWebhookUrl : null,
    location: place ?? null,
    role,
    can: { manage, join: viewer !== null && role === null },
    members:
      members?.map(({ username, name, ...member }) => ({
        ...member,
        name: username ?? name,
      })) ?? null,
    // Names are for people with an account, as on a tournament page.
    leaderboard: viewer ? await loadLeaderboard(db, games) : null,
    tournaments: await withPlayerCounts(db, games),
  }
}

export type SeriesPage = Awaited<ReturnType<typeof getSeriesPage>>

export async function listSeries(db: Db, viewer: Viewer | null) {
  const rows = await db
    .select({
      id: series.id,
      name: series.name,
      description: series.description,
      visibility: series.visibility,
      role: seriesMembers.role,
    })
    .from(series)
    .leftJoin(
      seriesMembers,
      and(
        eq(seriesMembers.seriesId, series.id),
        eq(seriesMembers.userId, viewer?.id ?? ''),
      ),
    )
    .where(
      or(
        eq(series.visibility, 'public'),
        eq(seriesMembers.userId, viewer?.id ?? ''),
      ),
    )
    .orderBy(asc(series.name))
    .limit(200)
  return {
    mine: rows.filter((row) => row.role !== null),
    open: rows.filter((row) => row.role === null),
  }
}

/** Series the viewer may add a tournament to. */
export function listManagedSeries(db: Db, viewer: Viewer) {
  return db
    .select({
      id: series.id,
      name: series.name,
      locationId: series.locationId,
      locationName: locations.name,
    })
    .from(series)
    .innerJoin(
      seriesMembers,
      and(
        eq(seriesMembers.seriesId, series.id),
        eq(seriesMembers.userId, viewer.id),
        eq(seriesMembers.role, 'organizer'),
      ),
    )
    .leftJoin(locations, eq(locations.id, series.locationId))
    .orderBy(asc(series.name))
}

async function checkLocation(
  tx: Tx,
  viewer: Viewer,
  locationId: string | null,
  current?: string | null,
) {
  if (!locationId || locationId === current) return
  const [place] = await tx
    .select({ ownerId: locations.ownerId })
    .from(locations)
    .where(eq(locations.id, locationId))
  if (place?.ownerId !== viewer.id) {
    throw new AppError('Choose one of your own locations')
  }
}

export function createSeries(db: Db, viewer: Viewer, values: SeriesValues) {
  return db.transaction(async (tx) => {
    await checkLocation(tx, viewer, values.locationId)
    const [created] = await tx
      .insert(series)
      .values(values)
      .returning({ id: series.id })
    if (!created) throw new Error('Insert returned no series')
    await tx.insert(seriesMembers).values({
      seriesId: created.id,
      userId: viewer.id,
      role: 'organizer',
    })
    return created
  })
}

export function updateSeries(
  db: Db,
  viewer: Viewer,
  id: string,
  values: SeriesValues,
) {
  return db.transaction(async (tx) => {
    const current = await lockManaged(tx, viewer, id)
    await checkLocation(tx, viewer, values.locationId, current.locationId)
    await tx.update(series).set(values).where(eq(series.id, id))
  })
}

export function deleteSeries(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    await tx.delete(series).where(eq(series.id, id))
  })
}

export async function joinSeries(db: Db, viewer: Viewer, id: string) {
  await loadVisible(db, viewer, id)
  await db
    .insert(seriesMembers)
    .values({ seriesId: id, userId: viewer.id })
    .onConflictDoNothing()
}

export function addSeriesMember(
  db: Db,
  viewer: Viewer,
  id: string,
  username: string,
) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    const person = await findUser(tx, username)
    const added = await tx
      .insert(seriesMembers)
      .values({ seriesId: id, userId: person.id })
      .onConflictDoNothing()
      .returning({ userId: seriesMembers.userId })
    if (added.length === 0) throw new AppError(`${username} is already in it`)
  })
}

async function assertAnotherOrganizer(tx: Tx, id: string, userId: string) {
  const organizers = await tx
    .select({ userId: seriesMembers.userId })
    .from(seriesMembers)
    .where(
      and(eq(seriesMembers.seriesId, id), eq(seriesMembers.role, 'organizer')),
    )
  if (!organizers.some((organizer) => organizer.userId !== userId)) {
    throw new AppError('A series needs at least one organizer')
  }
}

export function setSeriesRole(
  db: Db,
  viewer: Viewer,
  id: string,
  userId: string,
  role: Role,
) {
  return db.transaction(async (tx) => {
    await lockManaged(tx, viewer, id)
    if (role === 'player') await assertAnotherOrganizer(tx, id, userId)
    await tx
      .update(seriesMembers)
      .set({ role })
      .where(
        and(eq(seriesMembers.seriesId, id), eq(seriesMembers.userId, userId)),
      )
  })
}

/** Leaves a series, or removes someone else from one you organize. */
export function removeSeriesMember(
  db: Db,
  viewer: Viewer,
  id: string,
  userId: string,
) {
  return db.transaction(async (tx) => {
    await tx
      .select({ id: series.id })
      .from(series)
      .where(eq(series.id, id))
      .for('update')
    if (userId === viewer.id) await loadVisible(tx, viewer, id)
    else await lockManaged(tx, viewer, id)
    await assertAnotherOrganizer(tx, id, userId)
    await tx
      .delete(seriesMembers)
      .where(
        and(eq(seriesMembers.seriesId, id), eq(seriesMembers.userId, userId)),
      )
  })
}
