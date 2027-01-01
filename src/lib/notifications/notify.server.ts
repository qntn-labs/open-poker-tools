import '@tanstack/react-start/server-only'
import { setTimeout as wait } from 'node:timers/promises'
import { and, eq, gt, isNull, lte, ne } from 'drizzle-orm'
import type { Db } from '#/db'
import {
  clubMembers,
  clubs,
  locations,
  tournamentInvitations,
  tournamentOrganizers,
  tournamentPlayers,
  tournaments,
  user,
} from '#/db/schema'
import { env } from '#/env'
import type { Viewer } from '#/lib/auth/viewer'
import { renderEmail } from '#/lib/email/render'
import { sendEmail } from '#/lib/email/send'
import { plural } from '#/lib/format'
import { logger } from '#/lib/logger'
import { isSignUpOpen } from '#/lib/tournaments/permissions'
import { loadField } from '#/lib/tournaments/view.server'
import { formatWhen } from './alerts'
import {
  changeMessage,
  newGameMessage,
  postToDiscord,
  resultsMessage,
  signUpOpenMessage,
} from './discord'
import type { Change } from './discord'
import { notMuted, sendPush } from './push.server'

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
      clubName: clubs.name,
      webhook: clubs.discordWebhookUrl,
    })
    .from(tournaments)
    .leftJoin(locations, eq(locations.id, tournaments.locationId))
    .leftJoin(clubs, eq(clubs.id, tournaments.clubId))
    .where(eq(tournaments.id, id))
  if (!found) throw new Error('The tournament was deleted')
  const path = `/tournaments/${id}`
  return {
    ...found,
    path,
    url: new URL(path, env.BETTER_AUTH_URL).href,
    // A channel can have readers who are not in the club.
    discord: found.tournament.visibility === 'unlisted' ? found.webhook : null,
  }
}

/**
 * Tells a club about a new tournament, and again when sign-up opens later.
 * Nobody did the second one, so it has no `viewer`.
 */
export async function announceTournament(
  db: Db,
  viewer: Viewer | null,
  id: string,
) {
  const { tournament, place, clubName, path, url, discord } = await load(db, id)
  if (!tournament.clubId) return
  const organizersOnly = tournament.visibility === 'private'
  const members = await db
    .select({ userId: clubMembers.userId })
    .from(clubMembers)
    .where(
      and(
        eq(clubMembers.clubId, tournament.clubId),
        viewer ? ne(clubMembers.userId, viewer.id) : undefined,
        organizersOnly ? eq(clubMembers.role, 'organizer') : undefined,
      ),
    )
  const game = { ...tournament, place, url }
  const when = formatWhen(
    tournament.signUpOpensAt ?? tournament.startsAt,
    tournament.timeZone,
  )
  await Promise.all([
    discord &&
      postToDiscord(
        discord,
        viewer ? newGameMessage(game) : signUpOpenMessage(game),
      ),
    sendPush(
      db,
      members.map((member) => member.userId),
      {
        title: tournament.name,
        body: !viewer
          ? 'Sign-up is open. Tap to join.'
          : isSignUpOpen(tournament)
            ? `A new game in ${clubName}. Tap to join.`
            : `A new game in ${clubName}. Sign-up opens ${when}.`,
        path,
      },
      { alert: 'newGames' },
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

/** Between emails, to stay under the limit of the email service. */
const EMAIL_GAP_MS = 500

const CHANGE_TEXT: Record<
  Change,
  { title: (name: string) => string; text: (when: string) => string }
> = {
  moved: {
    title: (name) => `${name} has moved`,
    text: (when) => `It is now on ${when}.`,
  },
  canceled: {
    title: (name) => `${name} is canceled`,
    text: (when) => `The game on ${when} is not going ahead.`,
  },
  restored: {
    title: (name) => `${name} is back on`,
    text: (when) => `It is on ${when} after all.`,
  },
}

/** Tells everyone who is coming, by phone and by email. */
export async function notifyChange(
  db: Db,
  viewer: Viewer,
  id: string,
  change: Change,
) {
  const { tournament, place, path, url, discord } = await load(db, id)
  const [players, invited] = await Promise.all([
    db
      .select({ userId: user.id })
      .from(tournamentPlayers)
      .innerJoin(user, eq(user.id, tournamentPlayers.userId))
      .where(
        and(eq(tournamentPlayers.tournamentId, id), ne(user.id, viewer.id)),
      ),
    db
      .select({ userId: tournamentInvitations.userId })
      .from(tournamentInvitations)
      .where(eq(tournamentInvitations.tournamentId, id)),
  ])
  const when = formatWhen(tournament.startsAt, tournament.timeZone)
  const title = CHANGE_TEXT[change].title(tournament.name)
  const body = CHANGE_TEXT[change].text(place ? `${when} at ${place}` : when)
  await Promise.all([
    discord &&
      postToDiscord(
        discord,
        changeMessage(change, { ...tournament, place, url }),
      ),
    sendPush(
      db,
      [...players, ...invited].map((person) => person.userId),
      { title, body, path },
    ),
    emailPlayers(db, viewer, id, title, {
      intro: body,
      action: 'See the game',
      url,
      outro:
        'You get this because you joined the game. Turn these emails off under Account.',
    }),
  ])
}

async function emailPlayers(
  db: Db,
  viewer: Viewer,
  id: string,
  subject: string,
  content: Parameters<typeof renderEmail>[0],
) {
  const people = await db
    .select({ email: user.email })
    .from(tournamentPlayers)
    .innerJoin(user, eq(user.id, tournamentPlayers.userId))
    .where(
      and(
        eq(tournamentPlayers.tournamentId, id),
        ne(user.id, viewer.id),
        // Anyone can type an address. Only its owner can confirm it.
        eq(user.emailVerified, true),
        notMuted(db, user.id, 'changeEmails'),
      ),
    )
  for (const [index, { email }] of people.entries()) {
    if (index > 0) await wait(EMAIL_GAP_MS)
    try {
      await sendEmail({
        to: email,
        subject,
        ...renderEmail(content),
        metadata: { kind: 'game-change' },
      })
    } catch (error) {
      logger.error({ err: error }, 'Game email failed')
    }
  }
}

/** Tells the organizers of a club that someone wants to join it. */
export async function notifyRequest(db: Db, viewer: Viewer, clubId: string) {
  const [club] = await db
    .select({ name: clubs.name })
    .from(clubs)
    .where(eq(clubs.id, clubId))
  if (!club) return
  const organizers = await db
    .select({ userId: clubMembers.userId })
    .from(clubMembers)
    .where(
      and(eq(clubMembers.clubId, clubId), eq(clubMembers.role, 'organizer')),
    )
  await sendPush(
    db,
    organizers.map((organizer) => organizer.userId),
    {
      title: club.name,
      body: `${viewer.username} wants to join. Tap to answer.`,
      path: `/clubs/${clubId}`,
    },
    { alert: 'signUps' },
  )
}

/** Tells someone that an organizer let them into a club. */
export async function notifyMember(
  db: Db,
  viewer: Viewer,
  clubId: string,
  userId: string,
) {
  if (userId === viewer.id) return
  const [club] = await db
    .select({ name: clubs.name })
    .from(clubs)
    .where(eq(clubs.id, clubId))
  if (!club) return
  await sendPush(db, [userId], {
    title: club.name,
    body: 'You are in the club. Tap to see its games.',
    path: `/clubs/${clubId}`,
  })
}

/** Tells the organizers that someone joined or left. */
export async function notifySignUp(
  db: Db,
  viewer: Viewer,
  id: string,
  what: 'registered' | 'waitlisted' | 'left' | 'declined',
) {
  const { tournament, path } = await load(db, id)
  const organizers = await db
    .select({ userId: tournamentOrganizers.userId })
    .from(tournamentOrganizers)
    .where(
      and(
        eq(tournamentOrganizers.tournamentId, id),
        ne(tournamentOrganizers.userId, viewer.id),
      ),
    )
  if (organizers.length === 0) return
  const { counts } = await loadField(db, tournament)
  const players = tournament.maxPlayers
    ? `${counts.registered} of ${tournament.maxPlayers} players`
    : plural(counts.registered, 'player')
  const did = {
    registered: 'joined',
    waitlisted: 'is on the waiting list',
    left: 'left',
    declined: 'cannot make it',
  }[what]
  await sendPush(
    db,
    organizers.map((organizer) => organizer.userId),
    {
      title: tournament.name,
      body: `${viewer.username} ${did}. ${players}.`,
      path,
    },
    { alert: 'signUps' },
  )
}

const HOUR_MS = 3_600_000
const REMINDERS = [
  // The window ends early: after a long outage, "tomorrow" is not news.
  { column: 'dayReminderAt', from: 20 * HOUR_MS, to: 24 * HOUR_MS },
  { column: 'hourReminderAt', from: HOUR_MS / 6, to: HOUR_MS },
] as const

/** Sends whatever is due. Two servers doing this at once send it once. */
export async function sendDueAlerts(db: Db, now = new Date()) {
  const at = (ms: number) => new Date(now.getTime() + ms)
  const work: Array<Promise<unknown>> = []
  for (const { column, from, to } of REMINDERS) {
    const due = await db
      .update(tournaments)
      .set({ [column]: now })
      .where(
        and(
          eq(tournaments.status, 'scheduled'),
          isNull(tournaments[column]),
          gt(tournaments.startsAt, at(from)),
          lte(tournaments.startsAt, at(to)),
        ),
      )
      .returning({ id: tournaments.id })
    for (const { id } of due) work.push(remind(db, id, column))
  }
  const opened = await db
    .update(tournaments)
    .set({ signUpAnnouncedAt: now })
    .where(
      and(
        eq(tournaments.status, 'scheduled'),
        isNull(tournaments.signUpAnnouncedAt),
        lte(tournaments.signUpOpensAt, now),
      ),
    )
    .returning({ id: tournaments.id })
  for (const { id } of opened) work.push(announceTournament(db, null, id))
  for (const result of await Promise.allSettled(work)) {
    if (result.status === 'rejected')
      logger.error({ err: result.reason }, 'Alert not sent')
  }
}

async function remind(
  db: Db,
  id: string,
  column: (typeof REMINDERS)[number]['column'],
) {
  const { tournament, place, path } = await load(db, id)
  const players = await db
    .select({ userId: user.id })
    .from(tournamentPlayers)
    .innerJoin(user, eq(user.id, tournamentPlayers.userId))
    .where(
      and(
        eq(tournamentPlayers.tournamentId, id),
        eq(tournamentPlayers.status, 'registered'),
      ),
    )
  const soon = column === 'hourReminderAt'
  const when = formatWhen(
    tournament.startsAt,
    tournament.timeZone,
    soon ? 'time' : 'full',
  )
  const where = place ? ` at ${place}` : ''
  await sendPush(
    db,
    players.map((player) => player.userId),
    {
      title: tournament.name,
      body: soon
        ? `Starts at ${when}${where}.`
        : `${when}${where}. Can’t make it? Tap to leave the game.`,
      path,
    },
    { alert: 'reminders', ttl: soon ? 3600 : undefined },
  )
}
