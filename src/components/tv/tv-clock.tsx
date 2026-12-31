import { getRouteApi } from '@tanstack/react-router'
import { Bell, BellOff, Maximize } from 'lucide-react'
import { LocalTime } from '#/components/ui/local-time'
import { useClock } from '#/hooks/use-clock'
import { useLevelBell } from '#/hooks/use-level-bell'
import { usePolling } from '#/hooks/use-polling'
import { useWakeLock } from '#/hooks/use-wake-lock'
import { formatChips, formatMoney, ordinal } from '#/lib/format'
import {
  formatClock,
  isLateRegOpen,
  timeToBreak,
} from '#/lib/tournaments/clock'
import { levelNumber } from '#/lib/tournaments/levels'
import type { Level } from '#/lib/tournaments/levels'
import { cn } from '#/lib/utils'

const route = getRouteApi('/tv/$code')
/** As many places as fit in the side column. */
const SHOWN_PAYOUTS = 6

const blinds = (level: Extract<Level, { kind: 'blinds' }>) =>
  `${formatChips(level.smallBlind)} / ${formatChips(level.bigBlind)}`

/**
 * Always dark, and sized by the screen it is on: read from across a room, so
 * the time and the blinds take most of it.
 */
export function TvClock() {
  const display = route.useLoaderData()
  const { levels, counts, payouts, currency, status } = display
  usePolling('/tv/$code', 3000)
  useWakeLock()
  const reading = useClock(levels, display.clock, display.serverNow)
  const bell = useLevelBell(reading.level)
  const level = levels[reading.level]
  const next = levels[reading.level + 1]
  const isBreak = level?.kind === 'break'
  const untilBreak = timeToBreak(levels, reading)
  const lateReg = isLateRegOpen(levels, reading.level, display.lateRegLevels)
  const average = Math.round(
    (counts.entries * display.startingStack) / Math.max(1, counts.playing),
  )
  const bigBlind = level?.kind === 'blinds' ? level.bigBlind : 0

  const facts: Array<[string, string]> = [
    ['Players left', `${counts.playing} of ${counts.entries}`],
    [
      'Average stack',
      bigBlind
        ? `${formatChips(average)} (${Math.round(average / bigBlind)} BB)`
        : formatChips(average),
    ],
    ...(untilBreak
      ? [['Next break', formatClock(untilBreak)] as [string, string]]
      : []),
  ]

  return (
    <main className="dark grid min-h-svh grid-rows-[auto_1fr_auto] gap-[2vmin] bg-background p-[3vmin] text-foreground">
      <header className="flex items-center justify-between gap-6">
        <h1 className="font-hand truncate text-[max(1.25rem,4.5vmin)]">
          {display.name}
        </h1>
        <div className="flex shrink-0 gap-2 opacity-60 focus-within:opacity-100 hover:opacity-100">
          <button
            type="button"
            className="rounded-lg p-2.5 hover:bg-muted"
            aria-pressed={bell.on}
            aria-label="Ring when the level changes"
            onClick={() => void bell.toggle()}
          >
            {bell.on ? <Bell /> : <BellOff />}
          </button>
          <button
            type="button"
            className="rounded-lg p-2.5 hover:bg-muted"
            aria-label="Full screen"
            onClick={() =>
              void (document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen())
            }
          >
            <Maximize />
          </button>
        </div>
      </header>

      <div className="grid gap-[3vmin] landscape:grid-cols-[minmax(0,1fr)_minmax(15rem,24vw)]">
        <section
          className={cn(
            'drawn flex flex-col items-center justify-center gap-[1.5vmin] bg-card p-[2vmin] text-center',
            isBreak && 'border-live bg-live text-live-foreground',
          )}
        >
          {status === 'scheduled' ? (
            <>
              <p className="text-[4vmin]">Starts</p>
              <p className="font-hand text-[10vmin] leading-tight">
                <LocalTime date={display.startsAt} />
              </p>
              <p className="text-[4vmin] text-muted-foreground">
                {counts.playing} checked in
              </p>
            </>
          ) : status === 'finished' ? (
            <p className="font-hand text-[14vmin]">Game over</p>
          ) : (
            <>
              <p className="text-[4.5vmin] font-semibold">
                {isBreak
                  ? 'Break'
                  : `Level ${levelNumber(levels, reading.level)}`}
                {!reading.running && ' · Paused'}
              </p>
              <p
                role="timer"
                className={cn(
                  'font-hand text-[min(34vmin,24vw)] leading-[0.9] tabular-nums',
                  !reading.running && 'opacity-45',
                  !isBreak && reading.remainingMs <= 60_000 && 'text-live',
                )}
              >
                {formatClock(reading.remainingMs)}
              </p>
              {level?.kind === 'blinds' && (
                <p className="font-hand text-[min(15vmin,11vw)] leading-none">
                  {blinds(level)}
                </p>
              )}
              {level?.kind === 'blinds' && level.ante > 0 && (
                <p className="text-[5vmin] font-semibold">
                  Ante {formatChips(level.ante)}
                </p>
              )}
              {next && (
                <p
                  className={cn(
                    'text-[4vmin]',
                    !isBreak && 'text-muted-foreground',
                  )}
                >
                  Next:{' '}
                  {next.kind === 'break'
                    ? `${next.minutes} minute break`
                    : `${blinds(next)}${next.ante ? `, ante ${formatChips(next.ante)}` : ''}`}
                </p>
              )}
            </>
          )}
        </section>

        {payouts.length > 0 && (
          <section className="flex flex-col justify-center">
            <h2 className="text-[max(1rem,3vmin)] text-muted-foreground">
              Prize pool
            </h2>
            <p className="font-hand text-[max(1.5rem,6.5vmin)] leading-tight">
              {formatMoney(display.poolCents, currency)}
            </p>
            <ol className="mt-[2vmin] divide-y divide-rule border-t border-rule text-[max(1rem,3.6vmin)]">
              {payouts.slice(0, SHOWN_PAYOUTS).map((prize, index) => (
                <li
                  // oxlint-disable-next-line react/no-array-index-key -- the place is the identity
                  key={index}
                  className="flex justify-between gap-4 py-[1.1vmin]"
                >
                  <span className="text-muted-foreground">
                    {ordinal(index + 1)}
                  </span>
                  <span className="font-bold">
                    {formatMoney(prize, currency)}
                  </span>
                </li>
              ))}
            </ol>
            {payouts.length > SHOWN_PAYOUTS && (
              <p className="pt-[1vmin] text-[max(0.9rem,2.6vmin)] text-muted-foreground">
                {payouts.length} places paid
              </p>
            )}
          </section>
        )}
      </div>

      {status === 'running' && (
        <footer className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
          <dl className="flex flex-wrap gap-x-[6vmin] gap-y-3">
            {facts.map(([term, value]) => (
              <div key={term}>
                <dt className="text-[max(0.9rem,2.6vmin)] text-muted-foreground">
                  {term}
                </dt>
                <dd className="text-[max(1.2rem,4.6vmin)] leading-tight font-bold tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {lateReg && (
            <p className="text-[max(1rem,3vmin)] text-muted-foreground">
              Late registration is open through level {display.lateRegLevels}
            </p>
          )}
        </footer>
      )}
    </main>
  )
}
