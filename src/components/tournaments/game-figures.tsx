import { formatChips, formatMoney, ordinal } from '#/lib/format'
import { purchasePrice } from '#/lib/tournaments/purchases'
import type { PurchaseKind } from '#/lib/tournaments/purchases'
import type { Level } from '#/lib/tournaments/levels'
import type { TournamentPage } from '#/lib/tournaments/view.server'

/** "€20 for 10,000 chips" */
export function purchaseText(
  kind: PurchaseKind,
  tournament: Parameters<typeof purchasePrice>[1] & { currency: string },
) {
  const { cents, chips } = purchasePrice(kind, tournament)
  const price = cents ? formatMoney(cents, tournament.currency) : 'free'
  return `${price} for ${formatChips(chips)} chips`
}

export function PayoutTable({
  payouts,
  currency,
  places = [],
}: {
  payouts: number[]
  currency: string
  /** The place of each prize, where it is not simply the next one. */
  places?: number[]
}) {
  return (
    <ol className="rows">
      {payouts.map((prize, index) => (
        // The place is the identity of a payout.
        // oxlint-disable-next-line react/no-array-index-key
        <li key={index} className="flex items-baseline gap-4 py-2.5">
          <span className="w-9 font-semibold text-muted-foreground">
            {ordinal(places[index] ?? index + 1)}
          </span>
          <span className="ml-auto font-semibold">
            {formatMoney(prize, currency)}
          </span>
        </li>
      ))}
    </ol>
  )
}

export function levelText(level: Level | undefined) {
  if (!level) return 'Nothing: this is the last level'
  if (level.kind === 'break') return `${level.minutes} minute break`
  const blinds = `${formatChips(level.smallBlind)} / ${formatChips(level.bigBlind)}`
  return level.ante ? `${blinds}, ante ${formatChips(level.ante)}` : blinds
}

/** Where the game stands, in three numbers. */
export function Totals({ page }: { page: TournamentPage }) {
  const { counts, tournament } = page
  const items: Array<[string, string]> = [
    ['Left', `${counts.playing} of ${counts.entries}`],
    [
      'Average stack',
      formatChips(Math.round(page.chipsInPlay / Math.max(1, counts.playing))),
    ],
    [
      'Prize pool',
      page.poolCents
        ? formatMoney(page.poolCents, tournament.currency)
        : 'None',
    ],
  ]
  return (
    <dl className="grid grid-cols-3 gap-4 border-b border-rule pb-4">
      {items.map(([term, value]) => (
        <div key={term}>
          <dt className="text-sm text-muted-foreground">{term}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
