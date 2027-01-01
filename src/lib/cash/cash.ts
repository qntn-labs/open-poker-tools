/** A buy-in turns money into chips, a cash-out turns them back. */
export const MOVE_KINDS = ['buyIn', 'cashOut'] as const
export type MoveKind = (typeof MOVE_KINDS)[number]
export type Move = { kind: MoveKind; cents: number }

/** Where one player stands, from what they did in order. */
export function standing(moves: readonly Move[]) {
  const sum = (kind: MoveKind) =>
    moves.reduce(
      (total, move) => total + (move.kind === kind ? move.cents : 0),
      0,
    )
  const inCents = sum('buyIn')
  const outCents = sum('cashOut')
  const last = moves.at(-1)?.kind
  return {
    inCents,
    outCents,
    netCents: outCents - inCents,
    /** Someone who left can buy in again. */
    state:
      last === 'buyIn'
        ? ('playing' as const)
        : last === 'cashOut'
          ? ('left' as const)
          : ('waiting' as const),
  }
}
export type Standing = ReturnType<typeof standing>

/** All chips that were bought have to come back. */
export function addUp(players: readonly Standing[]) {
  const total = (key: 'inCents' | 'outCents') =>
    players.reduce((cents, player) => cents + player[key], 0)
  const inCents = total('inCents')
  const outCents = total('outCents')
  return {
    inCents,
    outCents,
    /** What should still be on the table, in money. */
    tableCents: inCents - outCents,
    playing: players.filter((player) => player.state === 'playing').length,
  }
}

export type Transfer = { from: string; to: string; cents: number }

/**
 * Who pays whom, with few payments: never more than one less than the number of
 * people. Amounts that match are settled between two people first. Only makes
 * sense when the amounts add up to nothing.
 */
export function settle(
  people: ReadonlyArray<{ id: string; netCents: number }>,
): Transfer[] {
  const open = people
    .filter((person) => person.netCents !== 0)
    .map((person) => ({ ...person }))
  const transfers: Transfer[] = []
  const pay = (
    from: (typeof open)[number],
    to: (typeof open)[number],
    cents: number,
  ) => {
    transfers.push({ from: from.id, to: to.id, cents })
    from.netCents += cents
    to.netCents -= cents
  }
  for (const loser of open) {
    const match = open.find(
      (other) => loser.netCents < 0 && other.netCents === -loser.netCents,
    )
    if (match) pay(loser, match, match.netCents)
  }
  for (;;) {
    const order = open.toSorted((a, b) => a.netCents - b.netCents)
    const [loser, winner] = [order[0], order.at(-1)]
    if (!loser || !winner || loser.netCents >= 0 || winner.netCents <= 0) break
    pay(loser, winner, Math.min(-loser.netCents, winner.netCents))
  }
  return transfers
}
