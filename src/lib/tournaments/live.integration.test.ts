import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db } from '#/db'
import { results, tournamentPlayers, tournaments } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { createGame, createUser, tournamentValues } from '#/test/fixtures'
import * as live from './live.server'
import * as manage from './manage.server'
import * as people from './people.server'
import type { KnockoutCorrection, TournamentValues } from './schemas'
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
    const player = await people.addGuest(db, host, id, name)
    await live.buyIn(db, host, player.id)
    players[name] = player.id
  }
  await live.controlClock(db, host, id, { type: 'start' })
  const read = () => getTournamentPage(db, host, id)
  return {
    id,
    players,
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

  it('brings back any player who is out, once', async () => {
    const game = await startGame()
    await live.eliminate(db, host, game.p('Cy'), null)
    await live.eliminate(db, host, game.p('Di'), null)
    const [first] = (await game.read()).knockouts
    const undo = () => live.undoElimination(db, host, game.id, first?.id ?? 0)
    await undo()
    expect(await game.places()).toEqual({
      Ann: null,
      Bo: null,
      Cy: null,
      Di: 4,
    })
    await expect(undo()).rejects.toThrow('in the meantime')
  })

  it('corrects who did a knockout and when, also after the game', async () => {
    const game = await startGame({
      maxReentries: 1,
      bountyType: 'fixed',
      bountyCents: 500,
    })
    await live.eliminate(db, host, game.p('Cy'), game.p('Di'))
    await live.eliminate(db, host, game.p('Di'), game.p('Ann'))
    await live.eliminate(db, host, game.p('Ann'), game.p('Bo'))
    await live.finish(db, host, game.id)

    const correct = async (
      index: number,
      change: KnockoutCorrection['change'],
    ) =>
      live.correctKnockout(db, host, {
        id: game.id,
        eliminationId: (await game.read()).knockouts[index]?.id ?? 0,
        change,
      })
    const saved = async () =>
      Object.fromEntries(
        (
          await db
            .select()
            .from(results)
            .where(eq(results.tournamentId, game.id))
        ).map((row) => [
          Object.entries(game.players).find(
            ([, id]) => id === row.playerId,
          )?.[0],
          [row.place, row.knockouts],
        ]),
      )
    expect(await saved()).toEqual({
      Bo: [1, 1],
      Ann: [2, 1],
      Di: [3, 1],
      Cy: [4, 0],
    })

    // Di cannot go out first and then knock out Cy.
    await expect(correct(0, { move: 'later' })).rejects.toThrow(
      'Di was out before Cy',
    )
    await expect(correct(1, { byPlayerId: game.p('Cy') })).rejects.toThrow(
      'still in',
    )
    const stale = (await game.read()).knockouts[0]?.id ?? 0
    await correct(0, { byPlayerId: game.p('Bo') })
    await correct(0, { move: 'later' })
    expect(await saved()).toEqual({
      Bo: [1, 2],
      Ann: [2, 1],
      Cy: [3, 0],
      Di: [4, 0],
    })
    await expect(
      live.correctKnockout(db, host, {
        id: game.id,
        eliminationId: stale,
        change: { move: 'later' },
      }),
    ).rejects.toThrow('in the meantime')
  })

  it('a re-entry adds to the prize pool and counts against the limit', async () => {
    const game = await startGame({ maxReentries: 1 })
    await live.eliminate(db, host, game.p('Cy'), null)
    await live.buyIn(db, host, game.p('Cy'))
    const after = await game.read()
    expect(after.poolCents).toBe(10_000)
    expect(after.counts).toMatchObject({ entries: 5, playing: 4 })
    await expect(
      live.undoElimination(
        db,
        host,
        game.id,
        after.lastOut?.eliminationId ?? 0,
      ),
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

  it('closes buy-ins once late entry ends', async () => {
    const game = await startGame({ lateRegLevels: 1 })
    await live.eliminate(db, host, game.p('Cy'), null)
    await live.controlClock(db, host, game.id, { type: 'goTo', level: 1 })
    expect((await game.read()).lateRegOpen).toBe(false)
    await expect(live.buyIn(db, host, game.p('Cy'))).rejects.toThrow(
      'Late entry is closed',
    )
    const late = await createUser('late')
    await expect(manage.register(db, late, game.id)).rejects.toThrow('too late')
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
  const friends = await Promise.all([1, 2, 3, 4].map(() => createUser('p')))
  const joined = await Promise.all(
    friends.map((person) => manage.register(db, person, id)),
  )
  expect(joined.filter((row) => row.status === 'registered')).toHaveLength(2)

  const seated = friends[joined.findIndex((row) => row.status === 'registered')]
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

it('pays out the whole pool when there are fewer players than paid places', async () => {
  const game = await startGame({ payoutShares: [4000, 2500, 1500, 1000, 1000] })
  for (const name of ['Ann', 'Bo', 'Cy'])
    await live.eliminate(db, host, game.p(name), null)
  await live.finish(db, host, game.id)
  const saved = await db
    .select()
    .from(results)
    .where(eq(results.tournamentId, game.id))
  expect(saved.reduce((sum, row) => sum + row.prizeCents, 0)).toBe(8000)
})

it('takes back a re-entry, but not one that already won a knockout', async () => {
  const game = await startGame({ bountyType: 'fixed', bountyCents: 500 })
  const ann = game.p('Ann')
  await live.eliminate(db, host, ann, game.p('Bo'))
  await live.buyIn(db, host, ann)
  expect((await game.read()).lastOut).toMatchObject({
    playerId: ann,
    reentered: true,
  })
  await live.eliminate(db, host, game.p('Cy'), ann)
  await expect(live.undoBuyIn(db, host, ann)).rejects.toThrow('knocked someone')

  const { lastOut } = await game.read()
  await live.undoElimination(db, host, game.id, lastOut?.eliminationId ?? 0)
  await live.undoBuyIn(db, host, ann)
  const after = await game.read()
  expect(after.counts).toMatchObject({ entries: 4, playing: 3 })
  expect(after.lastOut).toMatchObject({ playerId: ann, reentered: false })
})

it('keeps the blinds on the table when a played level is removed', async () => {
  const game = await startGame()
  const values = tournamentValues()
  await live.controlClock(db, host, game.id, { type: 'goTo', level: 3 })
  const blinds = async () => {
    const { tournament, clock } = await game.read()
    return tournament.levels[clock.level]
  }
  const playing = await blinds()
  await manage.updateTournament(db, host, game.id, {
    ...values,
    levels: values.levels.slice(1),
  })
  expect(await blinds()).toEqual(playing)
})

it('leaves the waiting list alone once sign-up is closed', async () => {
  const game = await startGame({ maxPlayers: 5, lateRegLevels: 0 })
  const [late, waiting] = await Promise.all([
    db
      .insert(tournamentPlayers)
      .values({ tournamentId: game.id, guestName: 'Late' })
      .returning(),
    db
      .insert(tournamentPlayers)
      .values({
        tournamentId: game.id,
        userId: (await createUser('waiting')).id,
        status: 'waitlisted',
      })
      .returning(),
  ])
  expect(waiting).toHaveLength(1)
  const { promoted } = await manage.removePlayerAsOrganizer(
    db,
    host,
    late[0]?.id ?? '',
  )
  expect(promoted).toEqual([])
})

describe('rebuys and add-ons', () => {
  const offer = {
    lateRegLevels: 1,
    maxRebuys: 2,
    rebuyCents: 1000,
    rebuyChips: 8000,
    addOnCents: 500,
    addOnChips: 12_000,
  }

  it('adds the money and the chips, up to the limit', async () => {
    const game = await startGame({
      ...offer,
      bountyType: 'fixed',
      bountyCents: 500,
    })
    const ann = game.p('Ann')
    await live.buyChips(db, host, ann, 'rebuy', 0)
    await live.buyChips(db, host, ann, 'rebuy', 1)
    await live.buyChips(db, host, ann, 'addOn', 0)
    await expect(live.buyChips(db, host, ann, 'rebuy', 2)).rejects.toThrow(
      'no rebuys left',
    )
    await expect(live.buyChips(db, host, ann, 'addOn', 1)).rejects.toThrow(
      'already took',
    )
    const after = await game.read()
    expect(after.poolCents).toBe(4 * 1500 + 2 * 1000 + 500)
    expect(after.chipsInPlay).toBe(4 * 10_000 + 2 * 8000 + 12_000)
    expect(after.payouts.reduce((a, b) => a + b, 0)).toBe(after.poolCents)
    expect(after.counts.entries).toBe(4)
  })

  it('charges once when two organizers tap together', async () => {
    const game = await startGame(offer)
    const taps = await Promise.allSettled([
      live.buyChips(db, host, game.p('Cy'), 'rebuy', 0),
      live.buyChips(db, host, game.p('Cy'), 'rebuy', 0),
    ])
    expect(taps.map((tap) => tap.status).toSorted()).toEqual([
      'fulfilled',
      'rejected',
    ])
    expect((await game.read()).poolCents).toBe(9000)
  })

  it('closes rebuys with late sign-up, and add-ons one level later', async () => {
    const game = await startGame(offer)
    const ann = game.p('Ann')
    await live.controlClock(db, host, game.id, { type: 'goTo', level: 1 })
    await expect(live.buyChips(db, host, ann, 'rebuy', 0)).rejects.toThrow(
      'Rebuys are closed',
    )
    await live.buyChips(db, host, ann, 'addOn', 0)
    await live.controlClock(db, host, game.id, { type: 'goTo', level: 2 })
    await expect(
      live.buyChips(db, host, game.p('Bo'), 'addOn', 0),
    ).rejects.toThrow('Add-ons are closed')
  })

  it('takes back the latest purchase first, also after a knockout', async () => {
    const game = await startGame(offer)
    const ann = game.p('Ann')
    const last = async () =>
      (await game.read()).players?.find((player) => player.id === ann)
        ?.lastPurchase?.id ?? 0
    await live.buyChips(db, host, ann, 'rebuy', 0)
    const rebuy = await last()
    await expect(live.undoBuyIn(db, host, ann)).rejects.toThrow('more chips')
    await live.buyChips(db, host, ann, 'addOn', 0)
    await expect(live.undoBuyChips(db, host, ann, rebuy)).rejects.toThrow(
      'in the meantime',
    )
    await live.undoBuyChips(db, host, ann, await last())
    await live.eliminate(db, host, ann, null)
    await expect(live.buyChips(db, host, ann, 'rebuy', 1)).rejects.toThrow(
      'not in play',
    )
    await live.undoBuyChips(db, host, ann, await last())
    expect((await game.read()).poolCents).toBe(8000)
  })

  it('after a re-entry, undo takes back the re-entry and keeps the rebuy', async () => {
    const game = await startGame(offer)
    const ann = game.p('Ann')
    const player = async () =>
      (await game.read()).players?.find((other) => other.id === ann)
    await live.buyChips(db, host, ann, 'rebuy', 0)
    const rebuy = (await player())?.lastPurchase?.id ?? 0
    await live.eliminate(db, host, ann, null)
    await live.buyIn(db, host, ann)
    expect(await player()).toMatchObject({ rebuys: 1, lastPurchase: null })
    await expect(live.undoBuyChips(db, host, ann, rebuy)).rejects.toThrow(
      'in the meantime',
    )
    await live.undoBuyIn(db, host, ann)
    expect((await game.read()).poolCents).toBe(9000)
    expect((await player())?.lastPurchase?.id).toBe(rebuy)
  })

  it('a new price leaves earlier rebuys as they were paid', async () => {
    const game = await startGame(offer)
    await live.buyChips(db, host, game.p('Ann'), 'rebuy', 0)
    await manage.updateTournament(
      db,
      host,
      game.id,
      tournamentValues({ ...offer, rebuyCents: 3000 }),
    )
    await live.buyChips(db, host, game.p('Bo'), 'rebuy', 0)
    expect((await game.read()).poolCents).toBe(8000 + 1000 + 3000)
  })

  it('only an organizer sells chips', async () => {
    const game = await startGame(offer)
    const other = await createUser('other')
    await expect(
      live.buyChips(db, other, game.p('Ann'), 'rebuy', 0),
    ).rejects.toThrow('Only an organizer')
  })
})

describe('a deal', () => {
  const saved = async (id: string) =>
    Object.fromEntries(
      (
        await db
          .select({
            name: tournamentPlayers.guestName,
            place: results.place,
            prize: results.prizeCents,
            bounty: results.bountyCents,
          })
          .from(results)
          .innerJoin(
            tournamentPlayers,
            eq(tournamentPlayers.id, results.playerId),
          )
          .where(eq(results.tournamentId, id))
      ).map(({ name, ...row }) => [name, row]),
    )

  it('by chips ends the game, and reopening takes it back', async () => {
    const game = await startGame({ payoutShares: [5000, 2500, 1500, 1000] })
    await live.eliminate(db, host, game.p('Di'), null)
    const stacks = [
      { playerId: game.p('Ann'), chips: 10_000 },
      { playerId: game.p('Bo'), chips: 20_000 },
      { playerId: game.p('Cy'), chips: 10_000 },
    ]
    await live.makeDeal(db, host, { id: game.id, totalCents: 7200, stacks })

    // 72 is left: 12 each, and 36 by chips.
    expect(await saved(game.id)).toEqual({
      Ann: { place: 2, prize: 2100, bounty: 0 },
      Bo: { place: 1, prize: 3000, bounty: 0 },
      Cy: { place: 2, prize: 2100, bounty: 0 },
      Di: { place: 4, prize: 800, bounty: 0 },
    })
    expect(await game.read()).toMatchObject({
      tournament: { status: 'finished', clockRunningSince: null },
      deal: { byChips: true, places: [1, 2, 2] },
      payouts: [3000, 2100, 2100, 800],
    })

    await live.reopen(db, host, game.id)
    expect(await saved(game.id)).toEqual({})
    expect((await game.read()).deal).toBeNull()
    await live.makeDeal(db, host, { id: game.id, totalCents: 7200, stacks })
  })

  it('evenly shares first place and pays out every bounty', async () => {
    const game = await startGame({ bountyType: 'fixed', bountyCents: 500 })
    await live.eliminate(db, host, game.p('Di'), game.p('Ann'))
    await live.eliminate(db, host, game.p('Cy'), null)
    await live.makeDeal(db, host, {
      id: game.id,
      totalCents: 6000,
      stacks: [
        { playerId: game.p('Ann'), chips: null },
        { playerId: game.p('Bo'), chips: null },
      ],
    })
    // Nobody was credited with Cy, so that bounty is split.
    expect(await saved(game.id)).toMatchObject({
      Ann: { place: 1, prize: 3000, bounty: 1250 },
      Bo: { place: 1, prize: 3000, bounty: 750 },
      Cy: { place: 3, prize: 0, bounty: 0 },
    })
  })

  it('is refused when the players or prizes are not what was agreed on', async () => {
    const game = await startGame()
    const stacks = ['Ann', 'Bo', 'Cy', 'Di'].map((name) => ({
      playerId: game.p(name),
      chips: 10_000,
    }))
    await live.eliminate(db, host, game.p('Di'), null)
    for (const wrong of [stacks, stacks.slice(0, 2), stacks.slice(1)])
      await expect(
        live.makeDeal(db, host, {
          id: game.id,
          totalCents: 8000,
          stacks: wrong,
        }),
      ).rejects.toThrow('changed in the meantime')
    const deal = { id: game.id, totalCents: 8000, stacks: stacks.slice(0, 3) }
    await expect(
      live.makeDeal(db, host, { ...deal, totalCents: 6000 }),
    ).rejects.toThrow('prizes changed')
    await expect(
      live.makeDeal(db, await createUser('guest'), deal),
    ).rejects.toThrow()
    expect((await game.read()).tournament.status).toBe('running')
  })
})

it('leaves out who never came, once the game is over', async () => {
  const game = await startGame({ maxPlayers: 5 })
  const absent = await createUser('absent')
  await manage.register(db, absent, game.id)
  const players = async () =>
    (await manage.listTournaments(db, host)).mine[0]?.players
  expect(await players()).toBe(5)
  for (const name of ['Ann', 'Bo', 'Cy'])
    await live.eliminate(db, host, game.p(name), null)
  await live.finish(db, host, game.id)
  expect(await players()).toBe(4)
  expect((await game.read()).counts.registered).toBe(4)
})

it('moves the game to the day it is played, only when asked', async () => {
  const planned = new Date(Date.now() + 7 * 24 * 3_600_000)
  const startsAt = async (playedNow: boolean) => {
    const id = await createGame(host, { startsAt: planned })
    for (const name of ['Ann', 'Bo']) {
      const player = await people.addGuest(db, host, id, name)
      await live.buyIn(db, host, player.id)
    }
    await live.controlClock(db, host, id, { type: 'start', playedNow })
    return (await getTournamentPage(db, host, id)).tournament.startsAt
  }
  expect(await startsAt(false)).toEqual(planned)
  expect((await startsAt(true)).getTime()).toBeLessThanOrEqual(Date.now())
})
