import { expect, it } from 'vitest'
import { db } from '#/db'
import * as clubs from '#/lib/clubs/clubs.server'
import * as live from '#/lib/tournaments/live.server'
import * as manage from '#/lib/tournaments/manage.server'
import * as people from '#/lib/tournaments/people.server'
import { getTournamentPage } from '#/lib/tournaments/view.server'
import { clubValues, createGame, createUser } from '#/test/fixtures'
import { listMyResults } from './results.server'

it('counts everything someone paid and won, in their own games', async () => {
  const host = await createUser('host')
  const ana = await createUser('ana')
  const { id: clubId } = await clubs.createClub(db, host, clubValues())
  await clubs.joinClub(db, ana, clubId)
  const id = await createGame(host, {
    clubId,
    visibility: 'members',
    // The bounty is a part of the buy-in.
    buyInCents: 2000,
    bountyType: 'fixed',
    bountyCents: 500,
    maxRebuys: 1,
    rebuyCents: 1000,
    rebuyChips: 5000,
  })
  await manage.register(db, ana, id)
  const me = (await getTournamentPage(db, ana, id)).me?.id ?? ''
  const { id: bo } = await people.addGuest(db, host, id, 'Bo')
  for (const player of [me, bo]) await live.buyIn(db, host, player)
  await live.controlClock(db, host, id, { type: 'start' })
  await live.buyChips(db, host, me, 'rebuy', 0)
  await live.eliminate(db, host, bo, me)
  expect(await listMyResults(db, ana)).toEqual([])
  await live.finish(db, host, id)

  // A pool of 2 × 15 and a rebuy of 10, and both bounties.
  expect(await listMyResults(db, ana)).toMatchObject([
    {
      id,
      club: { id: clubId },
      place: 1,
      players: 2,
      knockouts: 1,
      spentCents: 3000,
      wonCents: 5000,
    },
  ])
  expect(await listMyResults(db, host)).toEqual([])

  const player = await clubs.getClubPlayer(db, host, clubId, ana.id)
  expect(player).toMatchObject({
    name: ana.username,
    totals: { games: 1, wins: 1 },
    games: [{ id, place: 1, players: 2 }],
  })
  // What someone paid in is their own business.
  expect(JSON.stringify(player)).not.toContain('spent')
  const stranger = await createUser('stranger')
  await expect(
    clubs.getClubPlayer(db, stranger, clubId, ana.id),
  ).rejects.toThrow('not found')

  await clubs.removeClubMember(db, ana, clubId, ana.id)
  expect((await listMyResults(db, ana))[0]?.club).toBeNull()
})
