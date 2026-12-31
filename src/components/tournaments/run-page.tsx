import { Link, getRouteApi } from '@tanstack/react-router'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Trophy,
  Tv,
  Undo2,
} from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { Dialog } from '#/components/ui/dialog'
import { Empty, Section } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import { useClock } from '#/hooks/use-clock'
import { usePolling } from '#/hooks/use-polling'
import { formatChips, formatMoney, ordinal, plural } from '#/lib/format'
import { formatClock } from '#/lib/tournaments/clock'
import type { ClockAction } from '#/lib/tournaments/clock'
import { levelNumber } from '#/lib/tournaments/levels'
import type { Level } from '#/lib/tournaments/levels'
import {
  addGuest,
  admitFromWaitlist,
  buyIn,
  controlClock,
  eliminate,
  finish,
  removePlayer,
  reopen,
  undoBuyIn,
  undoElimination,
} from '#/lib/tournaments/tournaments.functions'
import type { FieldPlayer, TournamentPage } from '#/lib/tournaments/view.server'
import { cn } from '#/lib/utils'
import { SeatingControls, seatText } from './seating'
import { UsernameForm } from './tournament-page'

const route = getRouteApi('/_app/tournaments/$id/run')

function levelText(level: Level | undefined) {
  if (!level) return 'Nothing: this is the last level'
  if (level.kind === 'break') return `${level.minutes} minute break`
  const blinds = `${formatChips(level.smallBlind)} / ${formatChips(level.bigBlind)}`
  return level.ante ? `${blinds}, ante ${formatChips(level.ante)}` : blinds
}

type Run = ReturnType<typeof useAction>['run']

export function RunPage() {
  const page = route.useLoaderData()
  const { tournament, counts } = page
  const players = page.players ?? []
  const id = tournament.id
  const status = tournament.status
  usePolling('/_app/tournaments/$id/run', 4000, status !== 'finished')
  const { run, pending } = useAction()
  const [leaving, setLeaving] = useState<FieldPlayer | null>(null)

  const playing = players.filter((player) => player.state === 'playing')
  const out = players
    .filter((player) => player.state === 'out')
    .toSorted((a, b) => (a.place ?? 0) - (b.place ?? 0))
  const absent = players.filter(
    (player) => player.state === 'absent' && player.status === 'registered',
  )
  const waiting = players.filter((player) => player.status === 'waitlisted')
  const canBuyIn =
    status === 'scheduled' || (status === 'running' && page.lateRegOpen)
  const winner =
    status === 'running' && playing.length === 1 && out.length > 0
      ? playing[0]
      : undefined
  const lastOut = out[0]

  // Who did it only matters for the money when there are bounties.
  function knockOut(player: FieldPlayer) {
    if (tournament.bountyType === 'none') {
      void run(() =>
        eliminate({ data: { playerId: player.id, byPlayerId: null } }),
      )
    } else setLeaving(player)
  }

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-7">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/tournaments/$id"
          params={{ id }}
          className="flex min-w-0 items-center gap-2 rounded-lg font-semibold"
        >
          <ArrowLeft className="size-5 shrink-0" />
          <span className="truncate">{tournament.name}</span>
        </Link>
        <Button asChild variant="outline" size="sm">
          <Link to="/tv/$code" params={{ code: page.displayCode ?? '' }}>
            <Tv /> {page.displayCode}
          </Link>
        </Button>
      </div>

      {status !== 'finished' && !winner && (
        <ClockPanel page={page} run={run} pending={pending} />
      )}

      {winner && (
        <div className="drawn sticky top-2 z-20 grid gap-3 bg-live p-5 text-live-foreground">
          <p className="font-hand flex items-center gap-2 text-2xl">
            <Trophy /> {winner.name} wins
          </p>
          <Button
            size="lg"
            disabled={pending}
            onClick={() =>
              void run(() => finish({ data: { id } }), 'Results are saved')
            }
          >
            Finish and save the results
          </Button>
        </div>
      )}
      {status === 'finished' && (
        <div className="drawn flex flex-wrap items-center justify-between gap-3 bg-card p-5">
          <p className="font-hand text-2xl">This game is finished</p>
          <ConfirmButton
            variant="outline"
            title="Reopen this game?"
            description="The saved results are removed until you finish it again."
            confirm="Reopen"
            onConfirm={() => run(() => reopen({ data: { id } }))}
          >
            Reopen
          </ConfirmButton>
        </div>
      )}

      {status !== 'scheduled' && <Totals page={page} />}

      {!winner && <SeatingControls page={page} />}

      {playing.length > 0 && (
        <Section
          title={status === 'scheduled' ? 'Checked in' : 'In play'}
          aside={playing.length}
        >
          <PlayerRows players={playing} currency={tournament.currency}>
            {(player) =>
              status === 'running' && !winner ? (
                <>
                  <Button
                    variant="danger"
                    aria-label={`${player.name} is out`}
                    disabled={pending}
                    onClick={() => knockOut(player)}
                  >
                    Out
                  </Button>
                </>
              ) : (
                status === 'scheduled' && (
                  <Button
                    variant="outline"
                    aria-label={`Undo the buy-in of ${player.name}`}
                    disabled={pending}
                    onClick={() =>
                      void run(() =>
                        undoBuyIn({ data: { playerId: player.id } }),
                      )
                    }
                  >
                    Undo
                  </Button>
                )
              )
            }
          </PlayerRows>
        </Section>
      )}

      {status !== 'finished' && (
        <Section title="Not here yet" aside={absent.length || undefined}>
          <div className="grid gap-3">
            {absent.length > 0 ? (
              <PlayerRows players={absent} currency={tournament.currency}>
                {(player) => (
                  <>
                    <Button
                      variant="ghost"
                      aria-label={`Remove ${player.name}`}
                      disabled={pending}
                      onClick={() =>
                        void run(() =>
                          removePlayer({ data: { playerId: player.id } }),
                        )
                      }
                    >
                      Remove
                    </Button>
                    <Button
                      aria-label={`${player.name} buys in`}
                      disabled={pending || !canBuyIn}
                      onClick={() =>
                        void run(() => buyIn({ data: { playerId: player.id } }))
                      }
                    >
                      Buy in
                    </Button>
                  </>
                )}
              </PlayerRows>
            ) : (
              players.length === 0 && (
                <Empty>
                  Share the tournament link, or add players without an account
                  below.
                </Empty>
              )
            )}
            {canBuyIn ? (
              <UsernameForm
                label="Add a guest by name"
                action="Add"
                disabled={pending}
                onSubmit={(name) => run(() => addGuest({ data: { id, name } }))}
              />
            ) : (
              <p className="text-muted-foreground">
                Late registration is closed.
              </p>
            )}
          </div>
        </Section>
      )}

      {waiting.length > 0 && status !== 'finished' && (
        <Section title="Waiting list" aside={waiting.length}>
          <PlayerRows players={waiting} currency={tournament.currency}>
            {(player) => (
              <Button
                variant="outline"
                aria-label={`Let ${player.name} in`}
                disabled={pending}
                onClick={() =>
                  void run(() =>
                    admitFromWaitlist({ data: { playerId: player.id } }),
                  )
                }
              >
                Let in
              </Button>
            )}
          </PlayerRows>
        </Section>
      )}

      {out.length > 0 && (
        <Section title="Out" aside={out.length}>
          <PlayerRows players={out} currency={tournament.currency}>
            {(player) =>
              status === 'running' &&
              page.lateRegOpen &&
              player.entries <= tournament.maxReentries && (
                <Button
                  variant="outline"
                  aria-label={`${player.name} re-enters`}
                  disabled={pending}
                  onClick={() =>
                    void run(() => buyIn({ data: { playerId: player.id } }))
                  }
                >
                  Re-entry
                </Button>
              )
            }
          </PlayerRows>
        </Section>
      )}

      {status === 'running' && lastOut && page.lastEliminationId !== null && (
        <div className="sticky bottom-20 z-20 md:bottom-4">
          <Button
            variant="outline"
            size="lg"
            className="w-full shadow-lg"
            disabled={pending}
            onClick={() =>
              void run(() =>
                undoElimination({
                  data: { id, eliminationId: page.lastEliminationId ?? 0 },
                }),
              )
            }
          >
            <Undo2 />
            <span className="truncate">Undo the last player out</span>
          </Button>
        </div>
      )}

      <Dialog
        open={leaving !== null}
        onOpenChange={(open) => !open && setLeaving(null)}
        title={`Who knocked out ${leaving?.name ?? ''}?`}
        description="They get the bounty."
      >
        <div className="grid gap-2">
          {[
            ...playing.filter((player) => player.id !== leaving?.id),
            { id: null, name: 'Nobody in particular' },
          ].map((player) => (
            <Button
              key={player.id ?? 'nobody'}
              variant={player.id ? 'outline' : 'ghost'}
              size="lg"
              disabled={pending}
              onClick={() => {
                if (!leaving) return
                const playerId = leaving.id
                setLeaving(null)
                void run(() =>
                  eliminate({ data: { playerId, byPlayerId: player.id } }),
                )
              }}
            >
              <span className="truncate">{player.name}</span>
            </Button>
          ))}
        </div>
      </Dialog>
      {status === 'scheduled' && counts.playing < 2 && (
        <p className="text-center text-muted-foreground">
          Take at least two buy-ins, then start the clock.
        </p>
      )}
    </div>
  )
}

function ClockPanel({
  page,
  run,
  pending,
}: {
  page: TournamentPage
  run: Run
  pending: boolean
}) {
  const { tournament } = page
  const { levels } = tournament
  const reading = useClock(levels, page.clock, page.serverNow)
  const level = levels[reading.level]
  const isBreak = level?.kind === 'break'
  const act = (action: ClockAction) =>
    void run(() => controlClock({ data: { id: tournament.id, action } }))
  const started = tournament.status === 'running'

  return (
    <div
      className={cn(
        'drawn sticky top-2 z-20 grid gap-3 bg-card p-4 shadow-lg shadow-black/10',
        isBreak && 'bg-live text-live-foreground',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">
            {isBreak ? 'Break' : `Level ${levelNumber(levels, reading.level)}`}
          </p>
          <p className="font-hand text-2xl leading-tight sm:text-3xl">
            {isBreak ? 'Back soon' : levelText(level)}
          </p>
          <p
            className={cn('mt-1 text-sm', !isBreak && 'text-muted-foreground')}
          >
            Next: {levelText(levels[reading.level + 1])}
          </p>
        </div>
        <p
          role="timer"
          className="font-hand text-4xl leading-none tabular-nums sm:text-5xl"
        >
          {formatClock(reading.remainingMs)}
        </p>
      </div>
      <div className="grid grid-cols-[auto_auto_1fr_auto_auto] gap-2">
        <Button
          variant="outline"
          size="icon"
          className="text-foreground"
          aria-label="Previous level"
          disabled={!started || pending || reading.level === 0}
          onClick={() => act({ type: 'goTo', level: reading.level - 1 })}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          className="px-2 text-sm text-foreground"
          aria-label="Take one minute off"
          disabled={!started || pending}
          onClick={() => act({ type: 'addTime', ms: -60_000 })}
        >
          −1
        </Button>
        <Button
          variant={reading.running ? 'outline' : 'primary'}
          className={cn(reading.running && 'text-foreground')}
          disabled={pending || (!started && page.counts.playing < 2)}
          onClick={() => act({ type: reading.running ? 'pause' : 'start' })}
        >
          {reading.running ? <Pause /> : <Play />}
          {reading.running ? 'Pause' : started ? 'Resume' : 'Start'}
        </Button>
        <Button
          variant="outline"
          className="px-2 text-sm text-foreground"
          aria-label="Add one minute"
          disabled={!started || pending}
          onClick={() => act({ type: 'addTime', ms: 60_000 })}
        >
          +1
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="text-foreground"
          aria-label="Next level"
          disabled={!started || pending || reading.level === levels.length - 1}
          onClick={() => act({ type: 'goTo', level: reading.level + 1 })}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  )
}

function Totals({ page }: { page: TournamentPage }) {
  const { counts, tournament } = page
  const items: Array<[string, string]> = [
    ['Left', `${counts.playing} of ${counts.entries}`],
    [
      'Average stack',
      formatChips(
        Math.round(
          (counts.entries * tournament.startingStack) /
            Math.max(1, counts.playing),
        ),
      ),
    ],
    [
      'Prize pool',
      page.poolCents
        ? formatMoney(page.poolCents, tournament.currency)
        : 'None',
    ],
  ]
  return (
    <dl className="grid grid-cols-3 gap-4 border-y border-rule py-4">
      {items.map(([term, value]) => (
        <div key={term}>
          <dt className="text-sm text-muted-foreground">{term}</dt>
          <dd className="text-lg font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function PlayerRows({
  players,
  currency,
  children,
}: {
  players: FieldPlayer[]
  currency: string
  children: (player: FieldPlayer) => ReactNode
}) {
  return (
    <ul className="drawn divide-y divide-rule bg-card">
      {players.map((player) => {
        const won = player.prizeCents + player.bountyCents
        const notes = [
          seatText(player),
          player.place && ordinal(player.place),
          won > 0 && formatMoney(won, currency),
          player.entries > 1 && plural(player.entries, 'entry', 'entries'),
          player.knockouts > 0 && plural(player.knockouts, 'knockout'),
        ].filter(Boolean)
        return (
          <li
            key={player.id}
            className="flex min-h-16 items-center gap-2 px-4 py-2"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-lg font-semibold">
                {player.name}
              </span>
              {notes.length > 0 && (
                <span className="block truncate text-sm text-muted-foreground">
                  {notes.join(' · ')}
                </span>
              )}
            </span>
            {children(player)}
          </li>
        )
      })}
    </ul>
  )
}
