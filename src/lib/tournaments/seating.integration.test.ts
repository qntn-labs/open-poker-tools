import { expect, it } from 'vitest'
import { db } from '#/db'
import { createGame, createUser } from '#/test/fixtures'
import * as live from './live.server'
import * as manage from './manage.server'
import * as seating from './seating.server'
import { getTournamentPage } from './view.server'

it('seats late players, breaks a table and restores a seat on undo', async () => {
  const host = await createUser('host')
  const id = await createGame(host, { seatsPerTable: 3 })
  const join = async (name: string) => {
    const { id: playerId } = await manage.addGuest(db, host, id, name)
    await live.buyIn(db, host, playerId)
    return playerId
  }
  const read = async () => {
    const page = await getTournamentPage(db, host, id)
    const seats = (page.players ?? []).flatMap((p) =>
      p.table ? [{ playerId: p.id, table: p.table, seat: p.seat ?? 0 }] : [],
    )
    // Whatever happens, no two players share a seat.
    expect(new Set(seats.map((s) => `${s.table}/${s.seat}`)).size).toBe(
      seats.length,
    )
    return { ...page, seats }
  }

  for (const name of ['a', 'b', 'c', 'd', 'e']) await join(name)
  expect((await read()).seats).toHaveLength(0)
  await seating.draw(db, host, id)
  await live.controlClock(db, host, id, { type: 'start' })
  await join('late')
  expect((await read()).seats).toHaveLength(6)
  await join('later')
  const full = await read()
  expect(full.seats.filter((s) => s.table === 3)).toHaveLength(1)

  // One player out: six are left, so table 3 is no longer needed.
  const [gone] = full.seats.filter((s) => s.table === 1)
  if (!gone) throw new Error('Table 1 has players')
  await live.eliminate(db, host, gone.playerId, null)
  expect((await read()).seatingAdvice).toMatchObject({
    type: 'break',
    table: 3,
    moves: [{ table: 1, seat: gone.seat }],
  })
  await expect(seating.breakTable(db, host, id, 2)).rejects.toThrow('changed')
  await seating.breakTable(db, host, id, 3)
  expect((await read()).seatingAdvice).toBeNull()

  // The seat of the player who comes back is taken, so they get another.
  const { lastEliminationId } = await read()
  await live.undoElimination(db, host, id, lastEliminationId ?? 0)
  const after = await read()
  expect(after.seats).toHaveLength(7)

  // Moving to a taken seat swaps the two players.
  const [one, two] = after.seats
  if (!one || !two) throw new Error('Seven players are seated')
  await seating.movePlayer(db, host, { ...two, playerId: one.playerId })
  const swapped = (await read()).seats
  expect(swapped.find((s) => s.playerId === one.playerId)).toEqual({
    ...two,
    playerId: one.playerId,
  })
  expect(swapped.find((s) => s.playerId === two.playerId)).toEqual({
    ...one,
    playerId: two.playerId,
  })

  const stranger = await createUser('stranger')
  await expect(seating.draw(db, stranger, id)).rejects.toThrow('organizer')
})
