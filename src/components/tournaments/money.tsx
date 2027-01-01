import { formatChips, formatMoney, ordinal } from '#/lib/format'
import { purchasePrice } from '#/lib/tournaments/purchases'
import type { PurchaseKind } from '#/lib/tournaments/purchases'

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
  winners = [],
}: {
  payouts: number[]
  currency: string
  /** The place of each prize, where it is not simply the next one. */
  places?: number[]
  /** The name for each prize, once it is known. */
  winners?: Array<string | undefined>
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
          <span className="min-w-0 flex-1 truncate font-medium">
            {winners[index]}
          </span>
          <span className="font-semibold">{formatMoney(prize, currency)}</span>
        </li>
      ))}
    </ol>
  )
}
