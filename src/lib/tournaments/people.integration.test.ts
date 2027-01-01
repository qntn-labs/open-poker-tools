import { beforeAll, expect, it } from 'vitest'
import { db } from '#/db'
import type { Viewer } from '#/lib/auth/viewer'
import * as seriesService from '#/lib/series/series.server'
import { createGame, createUser } from '#/test/fixtures'
import * as live from './live.server'
import * as manage from './manage.server'
import * as people from './people.server'
import { getTournamentPage } from './view.server'

let host: Viewer
let ana: Viewer
beforeAll(async () => {
  host = await createUser('host')
  ana = await createUser('ana')
})

const names = async (viewer: Viewer, id: string) =>
  (await getTournamentPage(db, viewer, id)).players?.map(
    (player) => player.name,
  )

/** The first guest wins. */
async function played(seriesId: string | null, guests: string[]) {
  const id = await createGame(host, { seriesId })
  const ids: string[] = []
  for (const guest of guests) {
    const { id: playerId } = await people.addGuest(db, host, id, guest)
    await live.buyIn(db, host, playerId)
    ids.push(playerId)
  }
  await live.controlClock(db, host, id, { type: 'start' })
  for (const playerId of ids.slice(1).toReversed())
    await live.eliminate(db, host, playerId, null)
  await live.finish(db, host, id)
  return { id, first: ids[0] ?? '', second: ids[1] ?? '' }
}

it('moves the results of a guest to an account, and back', async () => {
  const { id: seriesId } = await seriesService.createSeries(db, host, {
    name: 'League',
    description: null,
    visibility: 'unlisted',
    locationId: null,
    discordWebhookUrl: null,
  })
  const one = await played(seriesId, ['Zoé', 'Bo'])
  const two = await played(seriesId, ['zoe', 'Bo'])
  const top = async () =>
    (await seriesService.getSeriesPage(db, host, seriesId)).leaderboard?.rows[0]
  expect(await top()).toMatchObject({ games: 2, wins: 2 })

  const others = await people.listGuestGames(db, host, one.first)
  expect(others.map((game) => game.playerId)).toEqual([two.first])
  await expect(
    people.linkGuest(db, host, one.first, ana.username, [two.second]),
  ).rejects.toThrow('different names')
  await people.linkGuest(db, host, one.first, ana.username, [two.first])
  expect(await top()).toMatchObject({ name: ana.username, games: 2, wins: 2 })
  expect((await getTournamentPage(db, ana, two.id)).me?.place).toBe(1)
  await expect(
    people.linkGuest(db, host, one.second, ana.username),
  ).rejects.toThrow('already bought in')

  // Only the person or an organizer can take it back.
  await expect(
    people.unlinkPlayer(db, await createUser('stranger'), two.first),
  ).rejects.toThrow('Only an organizer')
  await people.unlinkPlayer(db, ana, two.first)
  const after = await getTournamentPage(db, ana, two.id)
  expect(after.me).toBeNull()
  expect(after.players?.[0]).toMatchObject({ isGuest: true, place: 1 })
})

it('makes one player of someone who joined and was added as a guest', async () => {
  const id = await createGame(host, { maxPlayers: 2 })
  const waiting = await createUser('waiting')
  const { id: guest } = await people.addGuest(db, host, id, 'Ana')
  await manage.register(db, ana, id)
  await manage.register(db, waiting, id)
  const linked = await people.linkGuest(db, host, guest, ana.username)
  expect(linked.games).toEqual([{ id, promoted: [waiting.id] }])
  expect(await names(host, id)).toEqual([ana.username, waiting.username])
})

it('offers the people an organizer played with, once each', async () => {
  const organizer = await createUser('organizer')
  const before = await createGame(organizer)
  const now = await createGame(organizer)
  await manage.register(db, ana, before)
  await people.addGuest(db, organizer, before, 'Bo')
  await people.addGuest(db, organizer, now, 'bo')
  const known = await people.listKnownPeople(db, organizer, now)
  expect(known.map((person) => person.name).sort()).toEqual(
    ['Bo', ana.username].sort(),
  )

  await people.addKnownPlayer(db, organizer, now, ana.id)
  expect(await names(organizer, now)).toEqual(['bo', ana.username])
  await expect(people.addGuest(db, organizer, now, 'BÓ')).rejects.toThrow(
    'already in this game',
  )
  const stranger = await createUser('stranger')
  await expect(
    people.addKnownPlayer(db, organizer, now, stranger.id),
  ).rejects.toThrow('Invite this person first')
})
