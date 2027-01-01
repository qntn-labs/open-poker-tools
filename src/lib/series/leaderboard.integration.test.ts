import { expect, it } from 'vitest'
import { db } from '#/db'
import type { Viewer } from '#/lib/auth/viewer'
import * as live from '#/lib/tournaments/live.server'
import * as manage from '#/lib/tournaments/manage.server'
import * as people from '#/lib/tournaments/people.server'
import type { Visibility } from '#/lib/tournaments/permissions'
import { createGame, createUser } from '#/test/fixtures'
import {
  createSeries,
  getSeriesPage,
  joinSeries,
  listSeries,
} from './series.server'

/** Everyone buys in, and goes out from last to first. */
async function play(
  host: Viewer,
  seriesId: string,
  visibility: Visibility,
  names: string[],
) {
  const id = await createGame(host, { seriesId, visibility })
  const players: string[] = []
  for (const name of names) {
    const { id: playerId } = await people.addGuest(db, host, id, name)
    await live.buyIn(db, host, playerId)
    players.push(playerId)
  }
  await live.controlClock(db, host, id, { type: 'start' })
  for (const playerId of players.slice(1).toReversed())
    await live.eliminate(db, host, playerId, null)
  await live.finish(db, host, id)
}

it('counts the games a viewer may see, and matches guests by name', async () => {
  const host = await createUser('host')
  const { id } = await createSeries(db, host, {
    name: 'League',
    description: null,
    visibility: 'unlisted',
    locationId: null,
    discordWebhookUrl: null,
  })
  await play(host, id, 'unlisted', ['Ana', 'Bo'])
  await play(host, id, 'private', ['bo', 'Secret'])

  const board = async (viewer: Viewer | null) =>
    (await getSeriesPage(db, viewer, id)).leaderboard
  expect((await board(host))?.rows).toMatchObject([
    { games: 2, wins: 1, points: 24 },
    { name: 'Ana', points: 14 },
    { name: 'Secret', points: 10 },
  ])
  const stranger = await createUser('stranger')
  expect((await board(stranger))?.rows.map((row) => row.name)).toEqual([
    'Ana',
    'Bo',
  ])
  expect(await board(null)).toBeNull()
})

it('lists a series and its games for its members only', async () => {
  const host = await createUser('host')
  const { id } = await createSeries(db, host, {
    name: 'League',
    description: null,
    visibility: 'unlisted',
    locationId: null,
    discordWebhookUrl: null,
  })
  const game = await createGame(host, { seriesId: id })
  const member = await createUser('member')
  await joinSeries(db, member, id)
  expect((await manage.listTournaments(db, member)).series).toMatchObject([
    { id: game },
  ])
  expect(await listSeries(db, member)).toMatchObject([{ id }])

  const stranger = await createUser('stranger')
  expect(await manage.listTournaments(db, stranger)).toEqual({
    mine: [],
    invited: [],
    series: [],
  })
  expect(await listSeries(db, stranger)).toEqual([])
  // With the link, anyone can see what there is to join, but no private game.
  await createGame(host, { seriesId: id, visibility: 'private' })
  for (const viewer of [stranger, null]) {
    const page = await getSeriesPage(db, viewer, id)
    expect(page.tournaments.map((row) => row.id)).toEqual([game])
  }
})
