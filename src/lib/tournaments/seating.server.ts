import { and, desc, eq, isNull } from 'drizzle-orm'
import type { Db, Tx } from '#/db'
import { eliminations, entries } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'
import { lockManaged, lockManagedPlayer } from './access.server'
import type { Tournament } from './access.server'
import { adviseSeating, drawSeats } from './seating'
import type { Seat, Seated } from './seating'
import { loadField } from './view.server'

export const toColumns = ({ table, seat }: Seat) => ({
  tableNumber: table,
  seatNumber: seat,
})

function assertOpen(tournament: Tournament) {
  if (tournament.status === 'finished') {
    throw new AppError('This tournament is finished')
  }
}

/** Seats players on the entry they are playing now. */
async function seatPlayers(tx: Tx, moves: readonly Seated[]) {
  for (const { playerId, ...seat } of moves) {
    const [current] = await tx
      .select({ id: entries.id })
      .from(entries)
      .leftJoin(eliminations, eq(eliminations.entryId, entries.id))
      .where(and(eq(entries.playerId, playerId), isNull(eliminations.id)))
      .orderBy(desc(entries.number))
      .limit(1)
    if (!current) throw new AppError('This player is not in play')
    await tx
      .update(entries)
      .set(toColumns(seat))
      .where(eq(entries.id, current.id))
  }
}

/** Draws a new seat for everyone in play. Returns who got a seat. */
export function draw(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    const tournament = await lockManaged(tx, viewer, id)
    assertOpen(tournament)
    const { players } = await loadField(tx, tournament)
    const playing = players.filter((player) => player.state === 'playing')
    if (playing.length < 2) {
      throw new AppError('Check in at least two players first')
    }
    const seats = drawSeats(
      playing.map((player) => player.id),
      tournament.seatsPerTable,
    )
    await seatPlayers(tx, seats)
    return { id, moved: seats.map((seat) => seat.playerId) }
  })
}

/** Moves one player. Someone already in that seat takes theirs. */
export function movePlayer(
  db: Db,
  viewer: Viewer,
  { playerId, table, seat }: Seated,
) {
  return db.transaction(async (tx) => {
    const { tournament } = await lockManagedPlayer(tx, viewer, playerId)
    assertOpen(tournament)
    if (seat > tournament.seatsPerTable) {
      throw new AppError('That table has no such seat')
    }
    const { seated } = await loadField(tx, tournament)
    const from = seated.find((player) => player.playerId === playerId)
    if (!from) throw new AppError('Draw the seats first')
    const other = seated.find(
      (player) =>
        player.table === table &&
        player.seat === seat &&
        player.playerId !== playerId,
    )
    const moves = [
      { playerId, table, seat },
      ...(other ? [{ ...from, playerId: other.playerId }] : []),
    ]
    await seatPlayers(tx, moves)
    return { id: tournament.id, moved: moves.map((move) => move.playerId) }
  })
}

/** `table` is the one the organizer was told to break. */
export function breakTable(db: Db, viewer: Viewer, id: string, table: number) {
  return db.transaction(async (tx) => {
    const tournament = await lockManaged(tx, viewer, id)
    assertOpen(tournament)
    const { seated } = await loadField(tx, tournament)
    const advice = adviseSeating(seated, tournament.seatsPerTable)
    if (advice?.type !== 'break' || advice.table !== table) {
      throw new AppError('The tables changed in the meantime')
    }
    await seatPlayers(tx, advice.moves)
    return { id, moved: advice.moves.map((move) => move.playerId) }
  })
}
