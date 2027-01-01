export type BountyType = 'none' | 'fixed' | 'progressive'

export type StandingsInput = {
  players: Array<{ id: string }>
  entries: Array<{ id: string; playerId: string; number: number }>
  /** In the order they happened. */
  eliminations: Array<{ entryId: string; byPlayerId: string | null }>
  bounty: { type: BountyType; cents: number }
}

export type Standing = {
  playerId: string
  /** `absent` has registered but never bought in. */
  state: 'playing' | 'out' | 'absent'
  /** Set once a player is out, or is the last one left. */
  place: number | null
  entries: number
  knockouts: number
  bountyCents: number
}

/**
 * Works out every place from the eliminations alone. Undoing one, or a player
 * buying back in, therefore corrects all the places below it.
 */
export function calculateStandings(input: StandingsInput): Standing[] {
  const entriesByPlayer = Map.groupBy(input.entries, (entry) => entry.playerId)
  const playerByEntry = new Map(
    input.entries.map((entry) => [entry.id, entry.playerId]),
  )
  const outAt = new Map(
    input.eliminations.map((elimination, order) => [
      elimination.entryId,
      order,
    ]),
  )

  const knockouts = new Map<string, number>()
  for (const { byPlayerId } of input.eliminations) {
    if (byPlayerId) {
      knockouts.set(byPlayerId, (knockouts.get(byPlayerId) ?? 0) + 1)
    }
  }

  const bought = input.players.flatMap((player) => {
    const last = entriesByPlayer
      .get(player.id)
      ?.reduce((a, b) => (b.number > a.number ? b : a))
    return last ? [{ id: player.id, outOrder: outAt.get(last.id) ?? null }] : []
  })
  const playing = bought.filter((player) => player.outOrder === null)
  const out = bought
    .filter((player) => player.outOrder !== null)
    .sort((a, b) => (b.outOrder ?? 0) - (a.outOrder ?? 0))

  const winner = playing.length === 1 && out.length > 0 ? playing[0]?.id : null
  const places = new Map(
    out.map((player, index) => [player.id, playing.length + index + 1]),
  )
  if (winner) places.set(winner, 1)

  const bounties = calculateBounties(input, playerByEntry, winner ?? null)

  return input.players.map((player) => ({
    playerId: player.id,
    state: !entriesByPlayer.has(player.id)
      ? 'absent'
      : playing.some((other) => other.id === player.id)
        ? 'playing'
        : 'out',
    place: places.get(player.id) ?? null,
    entries: entriesByPlayer.get(player.id)?.length ?? 0,
    knockouts: knockouts.get(player.id) ?? 0,
    bountyCents: bounties.get(player.id) ?? 0,
  }))
}

function calculateBounties(
  { bounty, entries, eliminations }: StandingsInput,
  playerByEntry: Map<string, string>,
  winner: string | null,
) {
  const won = new Map<string, number>()
  if (bounty.type === 'none' || bounty.cents <= 0) return won
  const pay = (playerId: string, cents: number) =>
    won.set(playerId, (won.get(playerId) ?? 0) + cents)

  // What each entry's head is worth right now. A progressive bounty pays half
  // and puts the other half on the head of the player who won it.
  const heads = new Map(entries.map((entry) => [entry.id, bounty.cents]))
  // The entry a player is on when something happens is the first one that is
  // not out yet.
  const isOut = new Set<string>()
  const currentEntry = (playerId: string) =>
    entries
      .filter((entry) => entry.playerId === playerId && !isOut.has(entry.id))
      .sort((a, b) => a.number - b.number)[0]

  let unclaimed = 0
  for (const { entryId, byPlayerId } of eliminations) {
    if (!playerByEntry.has(entryId)) continue
    const head = heads.get(entryId) ?? 0
    isOut.add(entryId)
    heads.delete(entryId)

    if (!byPlayerId) {
      unclaimed += head
      continue
    }
    const target = currentEntry(byPlayerId)
    if (bounty.type === 'fixed' || !target) {
      pay(byPlayerId, head)
      continue
    }
    const cash = Math.ceil(head / 2)
    pay(byPlayerId, cash)
    heads.set(target.id, (heads.get(target.id) ?? 0) + head - cash)
  }

  // The winner keeps their own bounty, and any that nobody was credited with.
  if (winner) {
    const own = [...heads.values()].reduce((sum, head) => sum + head, 0)
    pay(winner, own + unclaimed)
  }
  return won
}
