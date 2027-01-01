import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db } from '#/db'
import { results, tournaments } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { createGame, createUser, tournamentValues } from '#/test/fixtures'
import * as live from './live.server'
import * as manage from './manage.server'
import type { TournamentValues } from './schemas'
import { getTournamentPage } from './view.server'

let host: Viewer

beforeEach(async () => {
  host = await createUser('host')
})

/** A running game with four guests bought in. */
async function startGame(overrides?: Partial<TournamentValues>) {
  const id = await createGame(host, overrides)
  const players: Record<string, string> = {}
  for (const name of ['Ann', 'Bo', 'Cy', 'Di']) {
    const player = await manage.addGuest(db, host, id, name)
    await live.buyIn(db, host, player.id)
    players[name] = player.id
  }
  await live.controlClock(db, host, id, { type: 'start' })
  const read = () => getTournamentPage(db, host, id)
  return {
    id,
    p: (name: string) => players[name] ?? '',
    read,
    places: async () =>
      Object.fromEntries(
        ((await read()).players ?? []).map((x) => [x.name, x.place]),
      ),
  }
}

describe('a full game', () => {
  it('keeps the winner and pays everyone', async () => {
    const game = await startGame()
    await live.eliminate(db, host, game.p('Cy'), game.p('Ann'))
    await live.eliminate(db, host, game.p('Ann'), game.p('Bo'))
    await expect(live.finish(db, host, game.id)).rejects.toThrow(
      'One player must be left',
    )
    await live.eliminate(db, host, game.p('Di'), null)
    await live.finish(db, host, game.id)

    expect(await game.places()).toEqual({ Bo: 1, Di: 2, Ann: 3, Cy: 4 })
    const saved = await db
      .select()
      .from(results)
      .where(eq(results.tournamentId, game.id))
    expect(saved).toHaveLength(4)
    expect(saved.find((row) => row.playerId === game.p('Bo'))).toMatchObject({
      place: 1,
      knockouts: 1,
      prizeCents: 8000,
    })
    await expect(
      live.controlClock(db, host, game.id, { type: 'start' }),
    ).rejects.toThrow('finished')

    await live.reopen(db, host, game.id)
    expect((await game.read()).tournament.status).toBe('running')
  })

  it('undo brings back only the last player out', async () => {
    const game = await startGame()
    await live.eliminate(db, host, game.p('Cy'), null)
    const first = (await game.read()).lastEliminationId ?? 0
    await live.eliminate(db, host, game.p('Di'), null)
    await expect(
      live.undoElimination(db, host, game.id, first),
    ).rejects.toThrow('in the meantime')
    const last = (await game.read()).lastEliminationId ?? 0
    await live.undoElimination(db, host, game.id, last)
    expect(await game.places()).toEqual({
      Ann: null,
      Bo: null,
      Cy: 4,
      Di: null,
    })
  })

  it('a re-entry adds to the prize pool and counts against the limit', async () => {
    const game = await startGame({ maxReentries: 1 })
    await live.eliminate(db, host, game.p('Cy'), null)
    await live.buyIn(db, host, game.p('Cy'))
    const after = await game.read()
    expect(after.poolCents).toBe(10_000)
    expect(after.counts).toMatchObject({ entries: 5, playing: 4 })
    await expect(
      live.undoElimination(db, host, game.id, after.lastEliminationId ?? 0),
    ).rejects.toThrow('re-entered')
    await live.eliminate(db, host, game.p('Cy'), null)
    await expect(live.buyIn(db, host, game.p('Cy'))).rejects.toThrow(
      'no re-entries left',
    )
  })

  it('records a player out once when two organizers tap together', async () => {
    const game = await startGame()
    const taps = await Promise.allSettled([
      live.eliminate(db, host, game.p('Cy'), null),
      live.eliminate(db, host, game.p('Cy'), null),
    ])
    expect(taps.map((tap) => tap.status).toSorted()).toEqual([
      'fulfilled',
      'rejected',
    ])
    expect((await game.read()).counts.playing).toBe(3)
  })

  it('closes buy-ins once late registration ends', async () => {
    const game = await startGame({ lateRegLevels: 1 })
    await live.eliminate(db, host, game.p('Cy'), null)
    await live.controlClock(db, host, game.id, { type: 'goTo', level: 1 })
    expect((await game.read()).lateRegOpen).toBe(false)
    await expect(live.buyIn(db, host, game.p('Cy'))).rejects.toThrow(
      'Late registration is closed',
    )
    const late = await createUser('late')
    await expect(manage.register(db, late, game.id)).rejects.toThrow('closed')
  })
})

it('needs two players to start', async () => {
  const id = await createGame(host)
  await expect(
    live.controlClock(db, host, id, { type: 'start' }),
  ).rejects.toThrow('at least two')
})

it('fills the last seat once and gives a freed seat to the waiting list', async () => {
  const id = await createGame(host, { maxPlayers: 2 })
  const people = await Promise.all([1, 2, 3, 4].map(() => createUser('p')))
  const joined = await Promise.all(
    people.map((person) => manage.register(db, person, id)),
  )
  expect(joined.filter((row) => row.status === 'registered')).toHaveLength(2)

  const seated = people[joined.findIndex((row) => row.status === 'registered')]
  if (seated) await manage.unregister(db, seated, id)
  expect((await getTournamentPage(db, host, id)).counts).toMatchObject({
    registered: 2,
    waitlisted: 1,
  })
})

it('changing the levels mid-game keeps the time already played', async () => {
  const game = await startGame()
  await db
    .update(tournaments)
    .set({ clockRunningSince: new Date(Date.now() - 5 * 60_000) })
    .where(eq(tournaments.id, game.id))
  await manage.updateTournament(
    db,
    host,
    game.id,
    tournamentValues({
      levels: [
        { kind: 'blinds', smallBlind: 25, bigBlind: 50, ante: 0, minutes: 15 },
      ],
    }),
  )
  const { clock } = await game.read()
  expect(clock.elapsedMs / 60_000).toBeCloseTo(5, 1)
  await expect(
    manage.updateTournament(
      db,
      host,
      game.id,
      tournamentValues({ buyInCents: 500 }),
    ),
  ).rejects.toThrow('cannot change once play starts')
})
