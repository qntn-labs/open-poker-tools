import '@tanstack/react-start/server-only'
import { and, eq, ne } from 'drizzle-orm'
import type { Db } from '#/db'
import { locations, series, seriesMembers, tournaments } from '#/db/schema'
import { env } from '#/env'
import type { Viewer } from '#/lib/auth/viewer'
import { logger } from '#/lib/logger'
import { loadField } from '#/lib/tournaments/view.server'
import { newGameMessage, postToDiscord, resultsMessage } from './discord'
import { sendPush } from './push.server'

/**
 * Sends in the background: a slow Discord must not hold up the game, and a
 * failure must not undo what the organizer did.
 */
export function inBackground(work: Promise<unknown>) {
  work.catch((error: unknown) =>
    logger.error({ err: error }, 'Notification not sent'),
  )
}

async function load(db: Db, id: string) {
  const [found] = await db
    .select({
      tournament: tournaments,
      place: locations.name,
      seriesName: series.name,
      seriesVisibility: series.visibility,
      webhook: series.discordWebhookUrl,
    })
    .from(tournaments)
    .leftJoin(locations, eq(locations.id, tournaments.locationId))
    .leftJoin(series, eq(series.id, tournaments.seriesId))
    .where(eq(tournaments.id, id))
  if (!found) throw new Error('The tournament was deleted')
  const path = `/tournaments/${id}`
  return {
    ...found,
    path,
    url: new URL(path, env.BETTER_AUTH_URL).href,
    // A channel can have readers who may not know about a private game.
    discord: found.tournament.visibility === 'private' ? null : found.webhook,
  }
}

/** Tells a series about a new tournament. */
export async function announceTournament(db: Db, viewer: Viewer, id: string) {
  const {
    tournament,
    place,
    seriesName,
    seriesVisibility,
    path,
    url,
    discord,
  } = await load(db, id)
  if (!tournament.seriesId) return
  // Anyone can join an open series, so only its organizers hear of these.
  const organizersOnly =
    tournament.visibility === 'private' && seriesVisibility !== 'private'
  const members = await db
    .select({ userId: seriesMembers.userId })
    .from(seriesMembers)
    .where(
      and(
        eq(seriesMembers.seriesId, tournament.seriesId),
        ne(seriesMembers.userId, viewer.id),
        organizersOnly ? eq(seriesMembers.role, 'organizer') : undefined,
      ),
    )
  await Promise.all([
    discord &&
      postToDiscord(discord, newGameMessage({ ...tournament, place, url })),
    sendPush(
      db,
      members.map((member) => member.userId),
      {
        title: tournament.name,
        body: `A new game in ${seriesName}. Tap to join.`,
        path,
      },
    ),
  ])
}

export async function announceResults(db: Db, id: string) {
  const { tournament, url, discord } = await load(db, id)
  if (!discord) return
  const { players } = await loadField(db, tournament)
  await postToDiscord(
    discord,
    resultsMessage(
      { ...tournament, url },
      players.flatMap(({ place, name, prizeCents, bountyCents }) =>
        place === null
          ? []
          : [{ place, name, wonCents: prizeCents + bountyCents }],
      ),
    ),
  )
}

export async function notifyInvited(
  db: Db,
  viewer: Viewer,
  id: string,
  userId: string,
) {
  const { tournament, path } = await load(db, id)
  await sendPush(db, [userId], {
    title: tournament.name,
    body: `${viewer.username} invited you. Tap to join.`,
    path,
  })
}

/** Tells someone that an organizer gave them the games they played as a guest. */
export async function notifyLinked(
  db: Db,
  viewer: Viewer,
  userId: string,
  ids: readonly string[],
) {
  const [id] = ids
  if (!id || userId === viewer.id) return
  const { tournament, path } = await load(db, id)
  const one = ids.length === 1
  await sendPush(db, [userId], {
    title: one ? tournament.name : `${ids.length} games are yours now`,
    body: `${viewer.username} linked ${one ? 'this game' : 'the games you played as a guest'} to your account.`,
    path: one ? path : '/tournaments',
  })
}

export async function notifyPromoted(
  db: Db,
  id: string,
  userIds: readonly string[],
) {
  if (userIds.length === 0) return
  const { tournament, path } = await load(db, id)
  await sendPush(db, userIds, {
    title: tournament.name,
    body: 'A place came free. You are off the waiting list and in the game.',
    path,
  })
}

/** Sends players their seat. The tables may be in another room. */
export async function notifySeated(
  db: Db,
  viewer: Viewer,
  id: string,
  playerIds: readonly string[],
) {
  const { tournament, path } = await load(db, id)
  const { players } = await loadField(db, tournament)
  await Promise.all(
    players.flatMap(({ id: playerId, userId, table, seat }) =>
      userId && userId !== viewer.id && table && playerIds.includes(playerId)
        ? sendPush(db, [userId], {
            title: `Table ${table}, seat ${seat}`,
            body: `Your seat in ${tournament.name}.`,
            path,
          })
        : [],
    ),
  )
}
