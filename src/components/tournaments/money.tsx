import { formatMoney, ordinal } from '#/lib/format'

export function PayoutTable({
  payouts,
  currency,
  winners = {},
}: {
  payouts: number[]
  currency: string
  /** Names by place, once they are known. */
  winners?: Record<number, string>
}) {
  return (
    <ol className="rows">
      {payouts.map((prize, index) => (
        // The place is the identity of a payout.
        // oxlint-disable-next-line react/no-array-index-key
        <li key={index} className="flex items-baseline gap-4 py-2.5">
          <span className="w-9 font-semibold text-muted-foreground">
            {ordinal(index + 1)}
          </span>
          <span className="min-w-0 flex-1 truncate font-medium">
            {winners[index + 1]}
          </span>
          <span className="font-semibold">{formatMoney(prize, currency)}</span>
        </li>
      ))}
    </ol>
  )
}
