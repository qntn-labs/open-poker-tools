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
 * what is left.
 */
export function calculatePayouts(
  poolCents: number,
  shares: PayoutShares,
): number[] {
  if (poolCents <= 0 || shares.length === 0) return []
  const unit = poolCents >= 10_000 ? 500 : poolCents >= 1000 ? 100 : 1
  const others = shares
    .slice(1)
    .map((share) => Math.floor((poolCents * share) / FULL_SHARE / unit) * unit)
  return [poolCents - others.reduce((sum, prize) => sum + prize, 0), ...others]
}
