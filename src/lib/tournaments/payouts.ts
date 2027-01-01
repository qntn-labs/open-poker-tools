/** Share of the prize pool per place, in hundredths of a percent. */
export type PayoutShares = number[]

export const FULL_SHARE = 10_000

const TABLES: Array<{ upTo: number; shares: PayoutShares }> = [
  { upTo: 4, shares: [10_000] },
  { upTo: 7, shares: [6500, 3500] },
  { upTo: 17, shares: [5000, 3000, 2000] },
  { upTo: 27, shares: [4000, 2800, 1900, 1300] },
  { upTo: 36, shares: [3700, 2500, 1700, 1200, 900] },
  { upTo: 45, shares: [3500, 2300, 1550, 1150, 850, 650] },
]

/** The usual split for a field: one table up to 45 entries, then the top 15%. */
export function defaultPayoutShares(entries: number): PayoutShares {
  const table = TABLES.find((row) => entries <= row.upTo)
  if (table) return table.shares

  const places = Math.round(entries * 0.15)
  const weights = Array.from({ length: places }, (_, i) => (i + 1) ** -0.9)
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  const shares = weights.map((weight) =>
    Math.floor((weight / total) * FULL_SHARE),
  )
  const rest = FULL_SHARE - shares.reduce((sum, share) => sum + share, 0)
  return shares.map((share, index) => (index === 0 ? share + rest : share))
}

/**
 * Prizes in cents, first place first. They always add up to the pool: each is
 * rounded down to an amount that is easy to pay in cash and first place takes
 * what is left. With fewer `players` than paid places, the places that nobody
 * can take are shared out over the others.
 */
export function calculatePayouts(
  poolCents: number,
  shares: PayoutShares,
  players = shares.length,
): number[] {
  const paid = shares.slice(0, players)
  if (poolCents <= 0 || paid.length === 0) return []
  const total = paid.reduce((sum, share) => sum + share, 0)
  const exact = paid.map((share) => (poolCents * share) / total)
  const smallest = exact.at(-1) ?? 0
  // Coarse enough for cash, but never so coarse that a paid place gets nothing.
  const unit =
    poolCents >= 10_000 && smallest >= 500
      ? 500
      : poolCents >= 1000 && smallest >= 100
        ? 100
        : smallest >= 10
          ? 10
          : 1
  const others = exact.slice(1).map((prize) => Math.floor(prize / unit) * unit)
  return [poolCents - others.reduce((sum, prize) => sum + prize, 0), ...others]
}

/**
 * Splits the prizes of the players who are left, for a deal. Everyone is sure
 * of the lowest of those prizes and the rest goes by chips, but nobody gets
 * more than first prize. Equal stacks therefore make an even split. In the
 * order of `stacks`, and always as much as the prizes together.
 */
export function splitPrizes(prizes: number[], stacks: number[]): number[] {
  const total = prizes.reduce((sum, prize) => sum + prize, 0)
  const highest = Math.max(0, ...prizes)
  // With more players than paid places, someone would have left with nothing.
  const lowest = prizes.length < stacks.length ? 0 : Math.min(...prizes)
  // The largest coin that pays every prize exactly and is small next to a share.
  const unit =
    [100, 10].find(
      (coin) =>
        total >= coin * 10 * stacks.length &&
        prizes.every((prize) => prize % coin === 0),
    ) ?? 1

  let chips = stacks.reduce((sum, stack) => sum + stack, 0)
  let rest = total - lowest * stacks.length
  const split = stacks
    .map((stack, index) => ({ stack, index }))
    // From the largest stack down, so what is over the limit goes to the others.
    .toSorted((a, b) => b.stack - a.stack)
    .map(({ stack, index }) => {
      const more = Math.min(highest - lowest, (rest * stack) / chips)
      chips -= stack
      rest -= more
      // Equal stacks must come out equal, whatever the divisions lost.
      const exact = Math.round((lowest + more) * 10_000) / 10_000
      const cents = Math.floor(exact / unit) * unit
      return { index, cents, short: exact - cents }
    })

  // Rounding down leaves a few coins, for whoever lost the most to it.
  let left = total - split.reduce((sum, share) => sum + share.cents, 0)
  for (const share of split.toSorted((a, b) => b.short - a.short)) {
    const coin = Math.min(unit, left)
    share.cents += coin
    left -= coin
  }
  return split.toSorted((a, b) => a.index - b.index).map(({ cents }) => cents)
}
