import { formatChips } from '#/lib/format'
import { levelNumber } from '#/lib/tournaments/levels'
import type { Level } from '#/lib/tournaments/levels'
import { cn } from '#/lib/utils'

export function LevelTable({
  levels,
  current,
}: {
  levels: Level[]
  current?: number
}) {
  return (
    <table className="drawn w-full border-separate border-spacing-0 bg-card text-right tabular-nums">
      <thead className="text-sm text-muted-foreground">
        <tr>
          <th className="px-3 py-2 text-left font-medium">Level</th>
          <th className="px-3 py-2 font-medium">Blinds</th>
          <th className="px-3 py-2 font-medium">Ante</th>
          <th className="px-3 py-2 font-medium">Time</th>
        </tr>
      </thead>
      <tbody>
        {levels.map((level, index) => (
          <tr
            // oxlint-disable-next-line react/no-array-index-key -- levels have no other identity
            key={index}
            aria-current={index === current ? 'step' : undefined}
            className={cn(
              '*:border-t *:px-3 *:py-2',
              level.kind === 'break' && 'text-muted-foreground',
              index === current && 'bg-live font-bold text-live-foreground',
            )}
          >
            <td className="text-left">
              {level.kind === 'break' ? '' : levelNumber(levels, index)}
            </td>
            <td>
              {level.kind === 'break'
                ? 'Break'
                : `${formatChips(level.smallBlind)} / ${formatChips(level.bigBlind)}`}
            </td>
            <td>
              {level.kind === 'blinds' && level.ante > 0
                ? formatChips(level.ante)
                : ''}
            </td>
            <td>{level.minutes} min</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
