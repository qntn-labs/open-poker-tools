import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '#/db'
import type { Viewer } from '#/lib/auth/viewer'
import * as library from '#/lib/library/library.server'
import * as seriesService from '#/lib/series/series.server'
import { createGame, createUser, tournamentValues } from '#/test/fixtures'
import * as live from './live.server'
import * as manage from './manage.server'
import * as people from './people.server'
import { getDisplay, getTournamentPage } from './view.server'

let host: Viewer
let player: Viewer
let stranger: Viewer

beforeEach(async () => {
  host = await createUser('host')
  player = await createUser('player')
  stranger = await createUser('stranger')
})

const page = (viewer: Viewer | null, id: string) =>
  getTournamentPage(db, viewer, id)

async function playerId(id: string, viewer: Viewer) {
  const found = (await page(host, id)).players?.find(
    (p) => p.userId === viewer.id,
  )
  if (!found) throw new Error(`${viewer.username} is not in the tournament`)
  return found.id
}

describe('a private tournament', () => {
  it('does not exist for strangers and visitors', async () => {
    const id = await createGame(host, { visibility: 'private' })
    await expect(page(stranger, id)).rejects.toThrow('not found')
    await expect(page(null, id)).rejects.toThrow('not found')
    await expect(manage.register(db, stranger, id)).rejects.toThrow('not found')
  })

  it('opens for people who are invited, registered or in its series', async () => {
    const { id: seriesId } = await seriesService.createSeries(db, host, {
      name: 'League',
      description: null,
      visibility: 'private',
      locationId: null,
      discordWebhookUrl: null,
    })
    const id = await createGame(host, { visibility: 'private', seriesId })
    await manage.invite(db, host, id, player.username)
    expect((await page(player, id)).can.register).toBe(true)
    await manage.register(db, player, id)
    expect((await page(player, id)).me?.status).toBe('registered')

    await seriesService.addSeriesMember(db, host, seriesId, stranger.username)
    expect((await page(stranger, id)).can).toEqual({
      manage: false,
      play: false,
      register: true,
    })
  })

  it('stays hidden from people who joined an open series themselves', async () => {
    const place = await library.saveLocation(db, host, null, {
      name: 'My place',
      address: '1 Secret Street',
      city: null,
      postcode: null,
    })
    const { id: seriesId } = await seriesService.createSeries(db, host, {
      name: 'League',
      description: null,
      visibility: 'unlisted',
      locationId: null,
      discordWebhookUrl: null,
    })
    await seriesService.joinSeries(db, stranger, seriesId)
    const open = await createGame(host, { seriesId, locationId: place.id })
    const secret = await createGame(host, { visibility: 'private', seriesId })
    const listed = async (viewer: Viewer) => ({
      series: (
        await seriesService.getSeriesPage(db, viewer, seriesId)
      ).tournaments.map((game) => game.id),
      home: (await manage.listTournaments(db, viewer)).series.map(
        (game) => game.id,
      ),
    })

    await expect(page(stranger, secret)).rejects.toThrow('not found')
    expect(await listed(stranger)).toEqual({ series: [open], home: [open] })
    expect((await page(stranger, open)).location?.address).toBeNull()

    await manage.invite(db, host, secret, stranger.username)
    expect((await page(stranger, secret)).can.register).toBe(true)
    expect((await listed(stranger)).series).toContain(secret)
  })

  it('opens for a site admin', async () => {
    const admin = await createUser('admin', { isAdmin: true })
    const id = await createGame(host, { visibility: 'private' })
    expect((await page(admin, id)).can.manage).toBe(true)
  })
})

describe('only an organizer', () => {
  it('can change a tournament or anyone in it', async () => {
    const id = await createGame(host)
    await manage.register(db, player, id)
    const target = await playerId(id, player)
    const attempts = [
      () => manage.removePlayerAsOrganizer(db, stranger, target),
      () => manage.updateTournament(db, stranger, id, tournamentValues()),
      () => manage.deleteTournament(db, stranger, id),
      () => manage.invite(db, stranger, id, host.username),
      () => people.addGuest(db, stranger, id, 'Guest'),
      () => manage.addOrganizer(db, stranger, id, stranger.username),
      () => manage.removeOrganizer(db, stranger, id, host.id),
      () => live.buyIn(db, stranger, target),
      () => live.undoBuyIn(db, stranger, target),
      () => live.eliminate(db, stranger, target, null),
      () => live.undoElimination(db, stranger, id, 1),
      () => live.controlClock(db, stranger, id, { type: 'start' }),
      () => live.finish(db, stranger, id),
      () => live.reopen(db, stranger, id),
      () => live.admitFromWaitlist(db, stranger, target),
    ]
    for (const attempt of attempts) {
      await expect(attempt()).rejects.toThrow('Only an organizer can do this')
    }
    expect((await page(host, id)).counts.registered).toBe(1)
  })

  it('can withdraw an invitation, and the invited person can decline it', async () => {
    const id = await createGame(host)
    await manage.invite(db, host, id, player.username)
    await expect(
      manage.removeInvitation(db, stranger, id, player.id),
    ).rejects.toThrow('Only an organizer')
    await manage.removeInvitation(db, player, id, player.id)
    expect((await page(host, id)).invitations).toEqual([])
  })

  it('can manage a series and its members', async () => {
    const { id } = await seriesService.createSeries(db, host, {
      name: 'League',
      description: null,
      visibility: 'unlisted',
      locationId: null,
      discordWebhookUrl: null,
    })
    await seriesService.joinSeries(db, player, id)
    await expect(
      seriesService.addSeriesMember(db, player, id, stranger.username),
    ).rejects.toThrow('Only an organizer')
    await expect(
      seriesService.removeSeriesMember(db, player, id, host.id),
    ).rejects.toThrow('Only an organizer')
    await expect(
      seriesService.setSeriesRole(db, player, id, player.id, 'organizer'),
    ).rejects.toThrow('Only an organizer')
    await expect(createGame(player, { seriesId: id })).rejects.toThrow(
      'Only an organizer of the series',
    )
  })
})

it('an organizer can leave a series unless they are the last one', async () => {
  const { id } = await seriesService.createSeries(db, host, {
    name: 'League',
    description: null,
    visibility: 'unlisted',
    locationId: null,
    discordWebhookUrl: null,
  })
  await expect(
    seriesService.removeSeriesMember(db, host, id, host.id),
  ).rejects.toThrow('at least one organizer')
  await seriesService.joinSeries(db, player, id)
  await seriesService.setSeriesRole(db, host, id, player.id, 'organizer')
  await seriesService.removeSeriesMember(db, host, id, host.id)
  const after = await seriesService.getSeriesPage(db, player, id)
  expect(after.members?.map((member) => member.userId)).toEqual([player.id])
})

it('shows visitors numbers but no names or address', async () => {
  const place = await library.saveLocation(db, host, null, {
    name: 'My place',
    address: '1 Secret Street',
    city: 'Geneva',
    postcode: null,
  })
  const id = await createGame(host, { locationId: place.id })
  await manage.register(db, player, id)

  const visitor = await page(null, id)
  expect(visitor).toMatchObject({
    players: null,
    organizers: [],
    counts: { registered: 1 },
    location: { name: 'My place', city: 'Geneva', address: null },
    displayCode: null,
  })
  expect(JSON.stringify(visitor)).not.toContain(player.username)
  expect((await page(stranger, id)).location?.address).toBeNull()
  expect((await page(player, id)).location?.address).toContain('Secret Street')
})

it('the screen code shows the clock without naming anyone', async () => {
  const id = await createGame(host, { visibility: 'private' })
  await people.addGuest(db, host, id, 'Marguerite')
  const code = (await page(host, id)).displayCode ?? ''
  const display = await getDisplay(db, code.toLowerCase())
  expect(display.name).toBe('Friday game')
  expect(JSON.stringify(display)).not.toContain('Marguerite')
  await expect(getDisplay(db, 'NOPE2345')).rejects.toThrow('screen code')
})

it('saved locations and structures belong to one account', async () => {
  const values = { name: 'Home', address: '1 St', city: null, postcode: null }
  const place = await library.saveLocation(db, host, null, values)
  await expect(
    library.saveLocation(db, stranger, place.id, values),
  ).rejects.toThrow('not found')
  await library.deleteLocation(db, stranger, place.id)
  expect(await library.listLocations(db, host)).toHaveLength(1)
  expect(await library.listLocations(db, stranger)).toEqual([])
  await expect(createGame(stranger, { locationId: place.id })).rejects.toThrow(
    'your own locations',
  )
})
