import { eq } from 'drizzle-orm'
import { beforeEach, expect, it, vi } from 'vitest'
import { sendNotification, WebPushError } from 'web-push'
import type * as webPush from 'web-push'
import { db } from '#/db'
import { emailDeliveries, pushSubscriptions, user } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import {
  addSeriesMember,
  createSeries,
  getSeriesPage,
  joinSeries,
} from '#/lib/series/series.server'
import * as manage from '#/lib/tournaments/manage.server'
import * as people from '#/lib/tournaments/people.server'
import { createGame, createUser, tournamentValues } from '#/test/fixtures'
import * as notify from './notify.server'
import { setAlert, subscribe } from './push.server'

vi.mock('web-push', async (original) => ({
  ...(await original<typeof webPush>()),
  sendNotification: vi.fn<typeof sendNotification>(),
}))
const send = vi.mocked(sendNotification)
const discord = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', discord)

const webhook = 'https://discord.com/api/webhooks/1/secret'
const endpoint = (viewer: Viewer) => `https://fcm.googleapis.com/${viewer.id}`
const subscribed = async (name: string) => {
  const viewer = await createUser(name)
  await subscribe(db, viewer, {
    endpoint: endpoint(viewer),
    keys: { p256dh: 'a', auth: 'b' },
  })
  return viewer
}
const sentTo = () => send.mock.calls.map(([to]) => to.endpoint)

beforeEach(() => {
  send.mockReset()
  discord.mockReset().mockImplementation(async () => new Response(null))
})

it('tells the members of a series, and Discord unless the game is private', async () => {
  const host = await subscribed('host')
  const member = await subscribed('member')
  await subscribed('stranger')
  const { id: seriesId } = await createSeries(db, host, {
    name: 'League',
    description: null,
    visibility: 'unlisted',
    locationId: null,
    discordWebhookUrl: webhook,
  })
  await joinSeries(db, member, seriesId)

  const open = await createGame(host, { seriesId })
  await notify.announceTournament(db, host, open)
  expect(sentTo()).toEqual([endpoint(member)])
  expect(discord).toHaveBeenCalledTimes(1)
  expect(discord.mock.calls[0]?.[0]).toBe(webhook)

  const secret = await createGame(host, { seriesId, visibility: 'private' })
  await notify.announceTournament(db, host, secret)
  await notify.announceResults(db, secret)
  // Anyone could have joined this series.
  expect(sentTo()).toHaveLength(1)
  expect(discord).toHaveBeenCalledTimes(1)

  // The address lets anyone post in the channel.
  expect((await getSeriesPage(db, host, seriesId)).discordWebhookUrl).toBe(
    webhook,
  )
  expect(
    JSON.stringify(await getSeriesPage(db, member, seriesId)),
  ).not.toContain('webhooks')
})

it('tells the first person on the waiting list that a place came free', async () => {
  const host = await createUser('host')
  const [first, second, third] = [
    await createUser('first'),
    await subscribed('second'),
    await subscribed('third'),
  ]
  const id = await createGame(host, { maxPlayers: 2 })
  await manage.register(db, await createUser('other'), id)
  for (const viewer of [first, second, third])
    await manage.register(db, viewer, id)
  expect(await manage.unregister(db, first, id)).toEqual({
    id,
    promoted: [second.id],
  })
  expect(
    await manage.updateTournament(
      db,
      host,
      id,
      tournamentValues({ maxPlayers: 9 }),
    ),
  ).toMatchObject({ id, promoted: [third.id] })
})

it('forgets a browser that no longer wants notifications', async () => {
  const host = await createUser('host')
  const guest = await subscribed('guest')
  const id = await createGame(host)
  send.mockRejectedValueOnce(new WebPushError('gone', 410, {}, '', ''))
  await notify.notifyInvited(db, host, id, guest.id)
  expect(
    await db.$count(pushSubscriptions, eq(pushSubscriptions.userId, guest.id)),
  ).toBe(0)
})

const HOUR = 3_600_000
const bodies = () =>
  send.mock.calls.map(([to, payload]) => [
    to.endpoint,
    JSON.parse(String(payload)).body,
  ])

it('reminds players once the day before and once an hour before', async () => {
  const host = await createUser('host')
  const player = await subscribed('player')
  const quiet = await subscribed('quiet')
  await setAlert(db, quiet, { alert: 'reminders', on: false })
  const startsAt = new Date('2030-01-11T19:00:00Z')
  const id = await createGame(host, { startsAt })
  for (const person of [player, quiet]) await manage.register(db, person, id)
  const before = (hours: number) =>
    notify.sendDueAlerts(db, new Date(startsAt.getTime() - hours * HOUR))

  await before(25)
  expect(send).not.toHaveBeenCalled()
  // Two servers looking at the same moment.
  await Promise.all([before(23.9), before(23.9)])
  expect(bodies()).toEqual([
    [
      endpoint(player),
      // 19:00 UTC is an hour later in Brussels.
      'Friday 11 January at 20:00. Can’t make it? Tap to leave the game.',
    ],
  ])
  await before(1)
  await before(0.9)
  expect(bodies().slice(1)).toEqual([[endpoint(player), 'Starts at 20:00.']])

  // Another date starts over. A canceled game stays quiet.
  const later = new Date(startsAt.getTime() + 48 * HOUR)
  const moved = await manage.updateTournament(
    db,
    host,
    id,
    tournamentValues({ startsAt: later }),
  )
  expect(moved.moved).toBe(true)
  await manage.cancelTournament(db, host, id)
  await notify.sendDueAlerts(db, new Date(later.getTime() - HOUR))
  expect(send).toHaveBeenCalledTimes(2)
  await manage.restoreTournament(db, host, id)
  await notify.sendDueAlerts(db, new Date(later.getTime() - HOUR))
  expect(send).toHaveBeenCalledTimes(3)
})

it('tells everyone who is coming that a game is called off', async () => {
  const host = await subscribed('host')
  const player = await subscribed('player')
  const invitee = await subscribed('invitee')
  const unconfirmed = await createUser('unconfirmed')
  const noEmail = await createUser('no-email')
  for (const { id: userId } of [player, noEmail])
    await db
      .update(user)
      .set({ emailVerified: true })
      .where(eq(user.id, userId))
  await setAlert(db, noEmail, { alert: 'changeEmails', on: false })
  const id = await createGame(host)
  for (const person of [host, player, unconfirmed, noEmail])
    await manage.register(db, person, id)
  await manage.invite(db, host, id, invitee.username)

  await manage.cancelTournament(db, host, id)
  await notify.notifyChange(db, host, id, 'canceled')
  expect(sentTo().toSorted()).toEqual(
    [endpoint(invitee), endpoint(player)].toSorted(),
  )
  const emails = await db.select().from(emailDeliveries)
  expect(emails).toHaveLength(1)
  expect(JSON.stringify(emails)).toContain(player.id)

  const [late, first] = [await createUser('late'), await createUser('first')]
  await expect(manage.register(db, late, id)).rejects.toThrow('canceled')
  await expect(people.addGuest(db, host, id, first.username)).rejects.toThrow(
    'canceled',
  )
})

it('tells organizers who joined, and members when sign-up opens', async () => {
  const host = await subscribed('host')
  const member = await subscribed('member')
  const { id: seriesId } = await createSeries(db, host, {
    name: 'League',
    description: null,
    visibility: 'private',
    locationId: null,
    discordWebhookUrl: webhook,
  })
  await addSeriesMember(db, host, seriesId, member.username)
  const signUpOpensAt = new Date(Date.now() + HOUR)
  const startsAt = new Date(Date.now() + 100 * HOUR)
  const id = await createGame(host, {
    seriesId,
    signUpOpensAt,
    startsAt,
    visibility: 'unlisted',
  })
  await expect(manage.register(db, member, id)).rejects.toThrow('not open yet')
  // The organizer can always take a seat.
  await manage.register(db, host, id)
  await notify.sendDueAlerts(db)
  expect(sentTo()).not.toContain(endpoint(member))
  send.mockClear()
  await notify.sendDueAlerts(db, signUpOpensAt)
  await notify.sendDueAlerts(db, signUpOpensAt)
  expect(new Set(sentTo())).toEqual(new Set([endpoint(host), endpoint(member)]))
  expect(bodies()[0]?.[1]).toBe('Sign-up is open. Tap to join.')
  expect(discord).toHaveBeenCalledTimes(1)

  send.mockClear()
  await manage.updateTournament(
    db,
    host,
    id,
    tournamentValues({ seriesId, startsAt, visibility: 'unlisted' }),
  )
  await manage.register(db, member, id)
  await notify.notifySignUp(db, member, id, 'registered')
  expect(bodies()).toEqual([
    [endpoint(host), `${member.username} joined. 2 players.`],
  ])
})
