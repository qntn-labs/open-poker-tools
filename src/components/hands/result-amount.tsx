import { formatChips } from '#/lib/format'
import { cn } from '#/lib/utils'

/** Chips won or lost, with its sign. */
export function ResultAmount({ chips }: { chips: number }) {
  return (
    <span
      className={cn(
        'font-title text-lg tabular-nums',
        chips > 0 ? 'text-primary' : 'text-muted-foreground',
      )}
    >
      {chips > 0 ? '+' : chips < 0 ? '−' : ''}
      {formatChips(Math.abs(chips))}
    </span>
  )
}
