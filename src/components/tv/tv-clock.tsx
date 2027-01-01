import { getRouteApi, useCanGoBack, useRouter } from '@tanstack/react-router'
import { ArrowLeft, Bell, BellOff, Maximize } from 'lucide-react'
import { LocalTime } from '#/components/ui/local-time'
import { useClock } from '#/hooks/use-clock'
import { useHydrated } from '#/hooks/use-hydrated'
import { useLevelBell } from '#/hooks/use-level-bell'
import { useLive } from '#/hooks/use-live'
import { useWakeLock } from '#/hooks/use-wake-lock'
import { formatChips, formatMoney, ordinal } from '#/lib/format'
import {
  formatClock,
  isLateRegOpen,
  nextStartTimes,
  startTimes,
  timeToBreak,
} from '#/lib/tournaments/clock'
import { levelNumber } from '#/lib/tournaments/levels'
import type { Level } from '#/lib/tournaments/levels'
import { getDisplay } from '#/lib/tournaments/tournaments.functions'
import { cn } from '#/lib/utils'

const route = getRouteApi('/tv/$code')
/** What fits next to the clock, and in the row below it. */
const SHOWN_LEVELS = 5
const SHOWN_PAYOUTS = 3

const blinds = (level: Extract<Level, { kind: 'blinds' }>) =>
  `${formatChips(level.smallBlind)} / ${formatChips(level.bigBlind)}`

/**
 * Always dark, and sized by the screen it is on: read from across a room, so
 * the time and the blinds take most of it.
 */
export function TvClock() {
  const { code } = route.useParams()
  const { data: display, offline } = useLive(
    route.useLoaderData(),
    (signal) => getDisplay({ data: { code }, signal }),
    3000,
  )
  const router = useRouter()
  // Only the browser knows how this page was opened.
  const hydrated = useHydrated()
  const canGoBack = useCanGoBack() && hydrated
  const { levels, counts, payouts, currency, status } = display
  useWakeLock()
  const reading = useClock(levels, display.clock, display.serverNow)
  const bell = useLevelBell(reading.level)
  const running = status === 'running'
  const over = status === 'finished' || status === 'canceled'
  const level = levels[reading.level]
  const isBreak = level?.kind === 'break'
  const note = running && level?.note
  const untilBreak = timeToBreak(levels, reading)
  const lateReg = isLateRegOpen(levels, reading.level, display.lateRegLevels)
  const average = Math.round(display.chipsInPlay / Math.max(1, counts.playing))

  const facts: Array<[string, string]> = [
    ...((running
      ? [
          ['Players', `${counts.playing} of ${counts.entries}`],
          ['Average stack', formatChips(average)],
          ...(untilBreak ? [['Next break', formatClock(untilBreak)]] : []),
        ]
      : []) as Array<[string, string]>),
    ...(payouts.length > 0
      ? [
          ['Prize pool', formatMoney(display.poolCents, currency)] as [
            string,
            string,
          ],
          ...payouts
            .slice(0, SHOWN_PAYOUTS)
            .map((prize, index): [string, string] => [
              ordinal(display.deal?.places[index] ?? index + 1),
              formatMoney(prize, currency),
            ]),
        ]
      : []),
  ]

  return (
    <main className="dark flex min-h-svh flex-col justify-between gap-[4vmin] bg-background px-[4.4vw] py-[5vmin] text-foreground">
      <header className="flex items-center justify-between gap-6 text-[max(1rem,3.4vmin)]">
        <div className="flex min-w-0 items-center gap-2">
          {canGoBack && (
            <button
              type="button"
              aria-label="Back"
              className="-ml-2.5 shrink-0 rounded-lg p-2.5 text-muted-foreground hover:bg-muted"
              onClick={() => router.history.back()}
            >
              <ArrowLeft />
            </button>
          )}
          <h1 className="truncate font-medium">{display.name}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-muted-foreground">
          {offline && <p className="mr-2 text-foreground">No connection</p>}
          {lateReg && !offline && !over && (
            <p className="mr-2 max-sm:hidden">
              Late entry until level {display.lateRegLevels} ends
            </p>
          )}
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

      {over ? (
        <p className="font-title text-[16vmin]">
          {status === 'canceled' ? 'Canceled' : 'Game over'}
        </p>
      ) : (
        <div className="my-auto grid items-center gap-[4.4vw] landscape:grid-cols-[minmax(0,1fr)_32vw]">
          {running ? (
            <section>
              <p
                className={cn(
                  'text-[max(1.1rem,4vmin)]',
                  isBreak
                    ? 'font-semibold text-primary'
                    : 'text-muted-foreground',
                )}
              >
                {isBreak
                  ? 'Break'
                  : `Level ${levelNumber(levels, reading.level)}`}
                {level?.kind === 'blinds' &&
                  level.ante > 0 &&
                  `, ante ${formatChips(level.ante)}`}
                {!reading.running && ', paused'}
              </p>
              <p
                role="timer"
                className={cn(
                  'mt-[2vmin] text-[26vw] leading-[0.85] font-semibold tracking-[-0.04em] landscape:text-[min(40vmin,20.5vw)]',
                  !reading.running && 'opacity-50',
                  reading.remainingMs <= 60_000 && 'text-primary',
                )}
              >
                {formatClock(reading.remainingMs)}
              </p>
              {level?.kind === 'blinds' && (
                <p
                  className={cn(
                    'font-title mt-[4vmin] whitespace-nowrap',
                    // Six figures on each side still have to fit.
                    level.bigBlind < 10_000
                      ? 'text-[min(13.5vmin,10vw)] leading-none'
                      : 'text-[min(9.5vmin,7vw)] leading-none',
                  )}
                >
                  {blinds(level)}
                </p>
              )}
            </section>
          ) : (
            <section>
              <p className="text-[max(1.1rem,4vmin)] text-muted-foreground">
                Starts
              </p>
              <p className="font-title mt-[1vmin] text-[min(12vmin,8vw)] leading-tight">
                <LocalTime date={display.startsAt} />
              </p>
              <p className="mt-[2vmin] text-[max(1.1rem,4vmin)] text-muted-foreground">
                {counts.playing} bought in
              </p>
            </section>
          )}
          <div className="grid gap-[3vmin]">
            <Timetable
              // A note takes the room of one level.
              shown={note ? SHOWN_LEVELS - 1 : SHOWN_LEVELS}
              levels={levels}
              first={running ? reading.level : 0}
              current={running ? reading.level : null}
              starts={
                running
                  ? nextStartTimes(levels, reading, reading.now)
                  : startTimes(levels, 0, display.startsAt)
              }
            />
            {note && (
              <p className="text-[max(1.1rem,4.5vmin)] leading-tight font-semibold">
                {note}
              </p>
            )}
          </div>
        </div>
      )}

      {facts.length > 0 && (
        <dl className="flex flex-wrap justify-between gap-x-[4vmin] gap-y-3 border-t border-rule pt-[3.5vmin]">
          {facts.map(([term, value], index) => (
            // After a deal, several prizes can be for the same place.
            // oxlint-disable-next-line react/no-array-index-key
            <div key={index}>
              <dt className="text-[max(0.9rem,3vmin)] text-muted-foreground">
                {term}
              </dt>
              <dd className="text-[max(1.2rem,5.2vmin)] leading-tight font-semibold">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </main>
  )
}

function Timetable({
  levels,
  shown,
  first,
  current,
  starts,
}: {
  levels: Level[]
  shown: number
  first: number
  current: number | null
  starts: Array<Date | null>
}) {
  return (
    <table
      aria-label="Blinds"
      className="w-full text-left text-[max(1rem,min(3.6vmin,2.1vw))]"
    >
      <tbody className="divide-y divide-rule">
        {levels.slice(first, first + shown).map((level, offset) => {
          const index = first + offset
          const now = index === current
          const start = starts[index]
          return (
            <tr
              key={index}
              aria-current={now ? 'step' : undefined}
              className={cn(
                '*:px-[1.2vw] *:py-[2.2vmin]',
                level.kind === 'break' && 'text-primary',
                now && 'bg-foreground text-background',
              )}
            >
              <td className="font-semibold">
                {now ? (
                  'Now'
                ) : start ? (
                  <LocalTime date={start} format="time" />
                ) : null}
              </td>
              <td className="whitespace-nowrap">
                {level.kind === 'break'
                  ? 'Break'
                  : `Level ${levelNumber(levels, index)}`}
                {level.kind === 'blinds' && level.ante > 0 && (
                  <span className="block text-[0.7em] leading-tight opacity-70">
                    ante {formatChips(level.ante)}
                  </span>
                )}
              </td>
              <td className="text-right font-semibold whitespace-nowrap">
                {level.kind === 'break'
                  ? `${level.minutes} min`
                  : blinds(level)}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
