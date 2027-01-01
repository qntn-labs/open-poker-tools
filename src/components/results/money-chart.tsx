import { useState } from 'react'
import { LocalTime } from '#/components/ui/local-time'
import { formatMoney } from '#/lib/format'
import type { runningTotal } from '#/lib/results/stats'

const WIDTH = 640
const HEIGHT = 200
const PAD = 10

export const signed = (cents: number, currency: string) =>
  `${cents > 0 ? '+' : ''}${formatMoney(cents, currency)}`

/**
 * Ahead or behind over time. The list under it has the same numbers, so the
 * chart is only for the eye.
 */
export function MoneyChart({
  points,
  currency,
}: {
  points: ReturnType<typeof runningTotal>
  currency: string
}) {
  const [active, setActive] = useState<number | null>(null)
  // Everyone starts at nothing.
  const totals = [0, ...points.map((point) => point.total)]
  const top = Math.max(...totals)
  const bottom = Math.min(...totals)
  const x = (index: number) =>
    PAD + (index / (totals.length - 1)) * (WIDTH - 2 * PAD)
  const y = (total: number) =>
    PAD + ((top - total) / (top - bottom || 1)) * (HEIGHT - 2 * PAD)
  const last = totals.length - 1
  const at = active ?? last
  const shown = points[at - 1]
  const total = totals[at] ?? 0
  const pick = (event: React.PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const along = (event.clientX - box.left) / box.width
    setActive(Math.min(last, Math.max(1, Math.round(along * last))))
  }
  return (
    <figure>
      <figcaption className="mb-3 flex min-h-12 items-baseline justify-between gap-4">
        <span className="font-title text-2xl">{signed(total, currency)}</span>
        {shown && (
          <span className="min-w-0 truncate text-right text-sm text-muted-foreground">
            {active === null
              ? 'after '
              : `${signed(shown.cents, currency)} in `}
            {shown.name}, <LocalTime date={shown.startsAt} format="date" />
          </span>
        )}
      </figcaption>
      <div
        aria-hidden
        className="relative touch-pan-y"
        onPointerDown={pick}
        onPointerMove={pick}
        onPointerLeave={() => setActive(null)}
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          className="block h-44 w-full overflow-visible"
        >
          <g vectorEffect="non-scaling-stroke">
            <line
              x1={0}
              x2={WIDTH}
              y1={y(0)}
              y2={y(0)}
              stroke="var(--outline)"
              vectorEffect="non-scaling-stroke"
            />
            {active !== null && (
              <line
                x1={x(at)}
                x2={x(at)}
                y1={0}
                y2={HEIGHT}
                stroke="var(--outline)"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <polyline
              points={totals
                .map((value, index) => `${x(index)},${y(value)}`)
                .join(' ')}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        </svg>
        <span
          className="absolute size-3 -translate-1/2 rounded-full border-2 border-background bg-primary"
          style={{
            left: `${(x(at) / WIDTH) * 100}%`,
            top: `${(y(total) / HEIGHT) * 100}%`,
          }}
        />
        <span
          className="absolute left-0 bg-background pr-1 text-xs text-muted-foreground"
          style={{ top: `calc(${(y(0) / HEIGHT) * 100}% - 0.55rem)` }}
        >
          0
        </span>
      </div>
    </figure>
  )
}
