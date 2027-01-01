import { eq } from 'drizzle-orm'
import { beforeEach, expect, it, vi } from 'vitest'
import { sendNotification, WebPushError } from 'web-push'
import type * as webPush from 'web-push'
import { db } from '#/db'
import { pushSubscriptions } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import {
  createSeries,
  getSeriesPage,
  joinSeries,
} from '#/lib/series/series.server'
import * as manage from '#/lib/tournaments/manage.server'
import { createGame, createUser, tournamentValues } from '#/test/fixtures'
import * as notify from './notify.server'
import { subscribe } from './push.server'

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
  ).toEqual({ id, promoted: [third.id] })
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
