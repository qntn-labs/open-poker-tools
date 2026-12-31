export type Seat = { table: number; seat: number }
export type Seated = Seat & { playerId: string }

/** What an organizer should do next to keep the tables fair. */
export type SeatingAdvice =
  /** Everyone fits on one table fewer. `moves` says where each player goes. */
  | { type: 'break'; table: number; moves: Seated[] }
  /** Two tables differ by more than one player. */
  | { type: 'balance'; from: number; to: Seat }

type Random = () => number

function shuffle<T>(items: readonly T[], random: Random): T[] {
  return items
    .map((item) => ({ item, order: random() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ item }) => item)
}

export function groupByTable<T extends Seat>(seated: readonly T[]) {
  return [...Map.groupBy(seated, (player) => player.table)]
    .toSorted(([a], [b]) => a - b)
    .map(([table, players]) => ({
      table,
      players: players.toSorted((a, b) => a.seat - b.seat),
    }))
}

/** Deals everyone to as few tables as possible, at most one player apart. */
export function drawSeats(
  playerIds: readonly string[],
  seatsPerTable: number,
  random: Random = Math.random,
): Seated[] {
  const tables = Math.ceil(playerIds.length / seatsPerTable)
  return shuffle(playerIds, random).map((playerId, index) => ({
    playerId,
    table: (index % tables) + 1,
    seat: Math.floor(index / tables) + 1,
  }))
}

export function freeSeats(
  seated: readonly Seat[],
  table: number,
  seatsPerTable: number,
) {
  const taken = new Set(
    seated.filter((other) => other.table === table).map(({ seat }) => seat),
  )
  return Array.from({ length: seatsPerTable }, (_, index) => index + 1).filter(
    (seat) => !taken.has(seat),
  )
}

/** A seat at the shortest table, or at a new one when all are full. */
export function findSeat(
  seated: readonly Seat[],
  seatsPerTable: number,
  random: Random = Math.random,
): Seat {
  const tables = groupByTable(seated)
  const shortest = tables
    .toSorted((a, b) => a.players.length - b.players.length)
    .find(({ table }) => freeSeats(seated, table, seatsPerTable).length > 0)
  if (!shortest) {
    const numbers = new Set(tables.map(({ table }) => table))
    let table = 1
    while (numbers.has(table)) table += 1
    return { table, seat: 1 }
  }
  const free = freeSeats(seated, shortest.table, seatsPerTable)
  const seat = free[Math.floor(random() * free.length)] ?? 1
  return { table: shortest.table, seat }
}

export function adviseSeating(
  seated: readonly Seated[],
  seatsPerTable: number,
): SeatingAdvice | null {
  const bySize = groupByTable(seated).toSorted(
    // Among equal tables the one with the highest number goes first.
    (a, b) => a.players.length - b.players.length || b.table - a.table,
  )
  const smallest = bySize[0]
  const largest = bySize.at(-1)
  if (!smallest || !largest || smallest === largest) return null

  if (Math.ceil(seated.length / seatsPerTable) < bySize.length) {
    const staying: Seated[] = seated.filter(
      ({ table }) => table !== smallest.table,
    )
    const moves = smallest.players.map(({ playerId }) => {
      // Not random: the plan shown and the plan carried out must be the same.
      const move = { playerId, ...findSeat(staying, seatsPerTable, () => 0) }
      staying.push(move)
      return move
    })
    return { type: 'break', table: smallest.table, moves }
  }
  if (largest.players.length - smallest.players.length > 1) {
    const seat = freeSeats(seated, smallest.table, seatsPerTable)[0] ?? 1
    return {
      type: 'balance',
      from: largest.table,
      to: { table: smallest.table, seat },
    }
  }
  return null
}
