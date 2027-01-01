import { expect, it } from 'vitest'
import { db } from '#/db'
import * as seriesService from '#/lib/series/series.server'
import * as live from '#/lib/tournaments/live.server'
import * as manage from '#/lib/tournaments/manage.server'
import * as people from '#/lib/tournaments/people.server'
import { getTournamentPage } from '#/lib/tournaments/view.server'
import { createGame, createUser } from '#/test/fixtures'
import { getHome } from './home.server'

const DAY = 24 * 3_600_000
const inDays = (days: number) => new Date(Date.now() + days * DAY)

it('puts the next game first and keeps results and standings at hand', async () => {
  const host = await createUser('host')
  const ana = await createUser('ana')
  const { id: seriesId } = await seriesService.createSeries(db, host, {
    name: 'League',
    description: null,
    visibility: 'unlisted',
    locationId: null,
    discordWebhookUrl: null,
  })
  await seriesService.joinSeries(db, ana, seriesId)

  // Never started, so it is neither next nor a result.
  await createGame(host, { startsAt: inDays(-3) })
  const played = await createGame(host, { seriesId, startsAt: inDays(-7) })
  await manage.register(db, ana, played)
  const bo = await people.addGuest(db, host, played, 'Bo')
  const page = await getTournamentPage(db, ana, played)
  const me = page.me?.id ?? ''
  await live.buyIn(db, host, me)
  await live.buyIn(db, host, bo.id)
  await live.controlClock(db, host, played, { type: 'start' })
  await live.eliminate(db, host, me, null)
  await live.finish(db, host, played)

  const later = await createGame(host, { startsAt: inDays(9) })
  const next = await createGame(host, { seriesId, startsAt: inDays(2) })
  await manage.invite(db, host, later, ana.username)

  expect(await getHome(db, host)).toMatchObject({
    next: { id: next, manage: true, me: null },
    later: [{ id: later }],
    invited: [],
    played: [{ id: played, winners: ['Bo'], me: null }],
    mySeries: [{ id: seriesId, games: 1, rank: null }],
  })
  expect(await getHome(db, ana)).toMatchObject({
    next: null,
    invited: [{ id: later }],
    series: [{ id: next }],
    played: [{ id: played, me: { place: 2, wonCents: 0 } }],
    mySeries: [{ id: seriesId, players: 2, rank: 2 }],
  })
  expect(await getHome(db, null)).toBeNull()
})
