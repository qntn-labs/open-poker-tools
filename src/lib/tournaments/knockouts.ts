/** One knockout. Their order decides every place. */
export type Knockout = {
  id: number
  playerId: string
  /** Which of their entries it ended: 1 is the first. */
  entry: number
  byPlayerId: string | null
}
type Player = { id: string; entries: number }

/** Whether someone still had chips when the knockout at `index` happened. */
function hadChips(
  player: Player,
  order: readonly Knockout[],
  index: number,
): boolean {
  const out = order.slice(0, index).filter((row) => row.playerId === player.id)
  return out.length < player.entries
}

/** Everyone who can have done the knockout at `index`. */
export function possibleHitters<T extends Player>(
  players: readonly T[],
  order: readonly Knockout[],
  index: number,
) {
  return players.filter(
    (player) =>
      player.id !== order[index]?.playerId && hadChips(player, order, index),
  )
}

/**
 * The first knockout that cannot have happened in this order: done by someone
 * who was out already, or ending a re-entry before the entry it followed.
 */
export function impossibleKnockout(
  players: readonly Player[],
  order: readonly Knockout[],
) {
  return order.find((row, index) => {
    const before = order
      .slice(0, index)
      .filter((other) => other.playerId === row.playerId)
    return (
      before.length !== row.entry - 1 ||
      (row.byPlayerId !== null &&
        !possibleHitters(players, order, index).some(
          (player) => player.id === row.byPlayerId,
        ))
    )
  })
}

/** Whether the knockout decided a place: the player did not buy back in. */
export function isFinal(players: readonly Player[], row: Knockout) {
  return players.some(
    (player) => player.id === row.playerId && player.entries === row.entry,
  )
}

/**
 * The knockouts with one of them moved past the next that decided a place, so
 * the two players swap places. Null when there is nobody to swap with.
 */
export function moveKnockout<T extends Knockout>(
  players: readonly Player[],
  order: readonly T[],
  id: number,
  to: 'earlier' | 'later',
) {
  const from = order.findIndex((row) => row.id === id)
  const moved = order[from]
  if (!moved || !isFinal(players, moved)) return null
  const places = (row: T) => row.id !== id && isFinal(players, row)
  const target =
    to === 'earlier'
      ? order.findLastIndex((row, index) => index < from && places(row))
      : order.findIndex((row, index) => index > from && places(row))
  if (target === -1) return null
  const next = [...order]
  next.splice(from, 1)
  next.splice(target, 0, moved)
  return next
}
