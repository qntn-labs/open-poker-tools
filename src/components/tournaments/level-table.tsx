import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { LocalTime } from '#/components/ui/local-time'
import { formatChips } from '#/lib/format'
import { levelNumber } from '#/lib/tournaments/levels'
import type { Level } from '#/lib/tournaments/levels'
import { cn } from '#/lib/utils'

/** What fits on a phone next to the rest of the page. */
const SHORT = 8

/** The blinds as a timetable. Without start times it shows the lengths. */
export function LevelTable({
  levels,
  starts,
  current,
}: {
  levels: Level[]
  starts?: Array<Date | null>
  current?: number
}) {
  const [all, setAll] = useState(false)
  const first = all ? 0 : (current ?? 0)
  const shown = levels
    .map((level, index) => ({ level, index }))
    .slice(first, all ? undefined : first + SHORT)
  const antes = levels.some((level) => level.kind === 'blinds' && level.ante)

  return (
    <div>
      <table className="w-full text-left">
        <thead className="text-sm text-muted-foreground *:*:pb-1.5 *:*:font-normal">
          <tr>
            <th className="w-22">{starts ? 'Starts' : 'Time'}</th>
            <th>Level</th>
            {antes && <th className="text-right">Ante</th>}
            <th className="text-right">Blinds</th>
          </tr>
        </thead>
        <tbody className="rows">
          {shown.map(({ level, index }) => {
            const now = index === current
            const start = starts?.[index]
            return (
              <tr
                key={index}
                aria-current={now ? 'step' : undefined}
                className={cn(
                  '*:py-2',
                  level.kind === 'break' && 'font-semibold text-primary',
                  now &&
                    'bg-foreground font-semibold text-background *:first:pl-3 *:last:pr-3',
                )}
              >
                <td className={cn(starts && 'font-semibold')}>
                  {now ? (
                    'Now'
                  ) : start ? (
                    <LocalTime date={start} format="time" />
                  ) : starts ? (
                    ''
                  ) : (
                    `${level.minutes} min`
                  )}
                </td>
                <td>
                  {level.kind === 'break'
                    ? 'Break'
                    : levelNumber(levels, index)}
                  {level.note && (
                    <span className="block text-sm font-normal opacity-70">
                      {level.note}
                    </span>
                  )}
                </td>
                {antes && (
                  <td className="text-right">
                    {level.kind === 'blinds' && level.ante > 0
                      ? formatChips(level.ante)
                      : ''}
                  </td>
                )}
                <td className="text-right font-semibold">
                  {level.kind === 'break'
                    ? starts && `${level.minutes} min`
                    : `${formatChips(level.smallBlind)} / ${formatChips(level.bigBlind)}`}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!all && shown.length < levels.length && (
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 -ml-3"
          onClick={() => setAll(true)}
        >
          Show all levels
        </Button>
      )}
    </div>
  )
}
