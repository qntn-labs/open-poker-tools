import { Link, getRouteApi, redirect } from '@tanstack/react-router'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Pause,
  Play,
  Trophy,
  Tv,
  Undo2,
} from 'lucide-react'
import { Fragment, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { Dialog } from '#/components/ui/dialog'
import { LocalTime } from '#/components/ui/local-time'
import { Empty, Section } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import { useClock } from '#/hooks/use-clock'
import { useHydrated } from '#/hooks/use-hydrated'
import { useLive } from '#/hooks/use-live'
import { formatChips, formatMoney, ordinal, plural } from '#/lib/format'
import { formatClock, isAnotherDay } from '#/lib/tournaments/clock'
import type { ClockAction } from '#/lib/tournaments/clock'
import { levelNumber } from '#/lib/tournaments/levels'
import type { Level } from '#/lib/tournaments/levels'
import { purchaseProblem, PURCHASE_KINDS } from '#/lib/tournaments/purchases'
import type { PurchaseKind } from '#/lib/tournaments/purchases'
import {
  addGuest,
  admitFromWaitlist,
  buyChips,
  buyIn,
  controlClock,
  eliminate,
  finish,
  getTournamentPage,
  removePlayer,
  reopen,
  undoBuyChips,
  undoBuyIn,
  undoElimination,
} from '#/lib/tournaments/tournaments.functions'
import type { FieldPlayer, TournamentPage } from '#/lib/tournaments/view.server'
import { cn } from '#/lib/utils'
import { DealButton } from './deal'
import { purchaseText } from './money'
import { SeatingControls, seatText } from './seating'
import { UsernameForm } from './tournament-page'

const route = getRouteApi('/_app/tournaments/$id/run')

function levelText(level: Level | undefined) {
  if (!level) return 'Nothing: this is the last level'
  if (level.kind === 'break') return `${level.minutes} minute break`
  const blinds = `${formatChips(level.smallBlind)} / ${formatChips(level.bigBlind)}`
  return level.ante ? `${blinds}, ante ${formatChips(level.ante)}` : blinds
}

const PURCHASE_LABELS: Record<PurchaseKind, string> = {
  rebuy: 'Rebuy',
  addOn: 'Add-on',
}

type Run = ReturnType<typeof useAction>['run']

export function RunPage() {
  const params = route.useParams()
  const { data: page, offline } = useLive(
    route.useLoaderData(),
    async (signal) => {
      const next = await getTournamentPage({ data: params, signal })
      if (!next.can.manage || next.tournament.status === 'canceled')
        throw redirect({ to: '/tournaments/$id', params })
      return next
    },
    4000,
  )
  const { tournament, counts } = page
  const players = page.players ?? []
  const id = tournament.id
  const status = tournament.status
  const { run, pending } = useAction()
  // The address this site is opened at is only known in the browser.
  const hydrated = useHydrated()
  const [leaving, setLeaving] = useState<FieldPlayer | null>(null)
  const [selected, setSelected] = useState<FieldPlayer | null>(null)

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

  const offers = (player: FieldPlayer) =>
    PURCHASE_KINDS.filter(
      (kind) => !purchaseProblem(kind, tournament, player, page.purchasesOpen),
    )

  // Between the last two there is only one person who can have done it.
  function knockOut(player: FieldPlayer) {
    const others = playing.filter((other) => other.id !== player.id)
    const [only] = others
    if (only && others.length === 1) {
      void run(() =>
        eliminate({ data: { playerId: player.id, byPlayerId: only.id } }),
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

      {status !== 'finished' && hydrated && (
        <p className="-mt-4 text-sm text-muted-foreground">
          On the TV, open{' '}
          <span className="font-medium break-all text-foreground">
            {window.location.host}/tv
          </span>{' '}
          and type {page.displayCode}.
        </p>
      )}

      {offline && (
        <output className="font-medium text-danger">
          No connection. Changes cannot be saved until it is back.
        </output>
      )}

      {status !== 'finished' && !winner && (
        <ClockPanel page={page} run={run} pending={pending} />
      )}

      {winner && (
        <div className="sticky top-0 z-20 -mx-5 grid gap-4 border-y border-rule bg-background px-5 py-4">
          <p className="font-title flex items-center gap-2 text-2xl">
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-rule py-4">
          <p className="font-title text-xl">This game is finished</p>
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
          title={
            status === 'scheduled'
              ? 'Bought in'
              : status === 'running'
                ? 'In play'
                : page.deal
                  ? 'Made a deal'
                  : 'Winner'
          }
          aside={playing.length}
        >
          <PlayerRows players={playing} currency={tournament.currency}>
            {(player) =>
              status === 'running' && !winner ? (
                <>
                  <ChipsButton
                    player={player}
                    offers={offers(player)}
                    disabled={pending}
                    onClick={() => setSelected(player)}
                  />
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
          {status === 'running' &&
            page.poolCents > 0 &&
            out.length > 0 &&
            playing.length > 1 &&
            playing.length <= tournament.seatsPerTable && (
              <DealButton page={page} playing={playing} />
            )}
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
                  Share the game link, or add players without an account below.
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
              <p className="text-muted-foreground">Late entry is closed.</p>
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
              status === 'running' && (
                <>
                  {player.lastPurchase && (
                    <ChipsButton
                      player={player}
                      offers={[]}
                      disabled={pending}
                      onClick={() => setSelected(player)}
                    />
                  )}
                  {page.lateRegOpen &&
                    player.entries <= tournament.maxReentries && (
                      <Button
                        variant="outline"
                        aria-label={`${player.name} re-enters`}
                        disabled={pending}
                        onClick={() =>
                          void run(() =>
                            buyIn({ data: { playerId: player.id } }),
                          )
                        }
                      >
                        Re-entry
                      </Button>
                    )}
                </>
              )
            }
          </PlayerRows>
        </Section>
      )}

      {status === 'running' && page.lastOut && (
        <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 -mx-5 bg-background px-5 py-3 md:bottom-0">
          <Button
            variant="outline"
            size="lg"
            className="w-full"
            disabled={pending}
            onClick={() => {
              const last = page.lastOut
              if (!last) return
              // Someone who bought back in has to leave that entry first.
              void run(() =>
                last.reentered
                  ? undoBuyIn({ data: { playerId: last.playerId } })
                  : undoElimination({
                      data: { id, eliminationId: last.eliminationId },
                    }),
              )
            }}
          >
            <Undo2 />
            <span className="truncate">
              Undo: {page.lastOut.name}{' '}
              {page.lastOut.reentered ? 're-entered' : 'is out'}
            </span>
          </Button>
        </div>
      )}

      <Dialog
        open={leaving !== null}
        onOpenChange={(open) => !open && setLeaving(null)}
        title={`Who knocked out ${leaving?.name ?? ''}?`}
        description={
          tournament.bountyType === 'none'
            ? 'It counts in the knockout stats.'
            : 'They get the bounty.'
        }
      >
        <div className="grid gap-2">
          {[
            ...playing
              .filter((player) => player.id !== leaving?.id)
              // Most likely someone at the same table.
              .toSorted(
                (a, b) =>
                  Number(b.table === leaving?.table) -
                  Number(a.table === leaving?.table),
              ),
            {
              id: null,
              name:
                tournament.bountyType === 'none'
                  ? 'Skip'
                  : 'Nobody in particular',
            },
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

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.name ?? ''}
        description={
          selected
            ? offers(selected).length > 0
              ? 'Take the money and hand over the chips, then tap what they bought.'
              : `Take back the ${lastBought(selected)} if it was a mistake. It leaves the prize pool.`
            : undefined
        }
      >
        {selected && (
          <div className="grid gap-2">
            {offers(selected).map((kind) => (
              <Button
                key={kind}
                variant="outline"
                size="lg"
                disabled={pending}
                onClick={() => {
                  setSelected(null)
                  const already =
                    kind === 'rebuy' ? selected.rebuys : selected.addOns
                  void run(() =>
                    buyChips({
                      data: { playerId: selected.id, kind, already },
                    }),
                  )
                }}
              >
                {PURCHASE_LABELS[kind]}: {purchaseText(kind, tournament)}
              </Button>
            ))}
            <Button
              variant={offers(selected).length > 0 ? 'ghost' : 'outline'}
              size="lg"
              disabled={pending}
              onClick={() => {
                const { id: playerId, lastPurchase } = selected
                setSelected(null)
                void run(() =>
                  lastPurchase
                    ? undoBuyChips({
                        data: { playerId, purchaseId: lastPurchase.id },
                      })
                    : undoBuyIn({ data: { playerId } }),
                )
              }}
            >
              <Undo2 />
              Undo the {lastBought(selected)}
            </Button>
          </div>
        )}
      </Dialog>
      {status === 'scheduled' && counts.playing < 2 && (
        <p className="text-center text-muted-foreground">
          Take at least two buy-ins, then start the clock.
        </p>
      )}
    </div>
  )
}

/** What undo takes back: always the latest thing a player paid for. */
function lastBought(player: FieldPlayer) {
  if (player.lastPurchase) {
    return player.lastPurchase.kind === 'rebuy' ? 'last rebuy' : 'add-on'
  }
  return player.entries > 1 ? 're-entry' : 'buy-in'
}

/** Opens what a player can still buy, and the way to take a mistake back. */
function ChipsButton({
  player,
  offers,
  disabled,
  onClick,
}: {
  player: FieldPlayer
  offers: PurchaseKind[]
  disabled: boolean
  onClick: () => void
}) {
  const [first] = offers
  return first ? (
    <Button
      variant="outline"
      aria-label={`${PURCHASE_LABELS[first]} for ${player.name}`}
      disabled={disabled}
      onClick={onClick}
    >
      {PURCHASE_LABELS[first]}
    </Button>
  ) : (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Correct ${player.name}`}
      disabled={disabled}
      onClick={onClick}
    >
      <Ellipsis />
    </Button>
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
  const [asking, setAsking] = useState(false)
  const early = tournament.startsAt > page.serverNow
  const start = (playedNow: boolean) => {
    setAsking(false)
    act({ type: 'start', playedNow })
  }

  return (
    <div className="sticky top-0 z-20 -mx-5 grid gap-4 border-b border-rule bg-background px-5 pt-2 pb-4">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p
            className={cn(
              'text-sm',
              isBreak ? 'font-semibold text-primary' : 'text-muted-foreground',
            )}
          >
            {isBreak ? 'Break' : `Level ${levelNumber(levels, reading.level)}`}
          </p>
          <p className="font-title text-2xl leading-tight">
            {isBreak ? 'Back soon' : levelText(level)}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Next: {levelText(levels[reading.level + 1])}
          </p>
          {level?.note && <p className="mt-1 font-semibold">{level.note}</p>}
        </div>
        <p
          role="timer"
          className="font-title text-[3.25rem] leading-none tracking-tighter sm:text-6xl"
        >
          {formatClock(reading.remainingMs)}
        </p>
      </div>
      <div className="grid grid-cols-[auto_auto_1fr_auto_auto] gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous level"
          disabled={!started || pending || reading.level === 0}
          onClick={() => act({ type: 'goTo', level: reading.level - 1 })}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          className="px-3 text-sm"
          aria-label="Take one minute off"
          disabled={!started || pending}
          onClick={() => act({ type: 'addTime', ms: -60_000 })}
        >
          −1
        </Button>
        <Button
          disabled={pending || (!started && page.counts.playing < 2)}
          onClick={() => {
            if (reading.running) act({ type: 'pause' })
            else if (!started && isAnotherDay(tournament.startsAt, new Date()))
              setAsking(true)
            else act({ type: 'start' })
          }}
        >
          {reading.running ? <Pause /> : <Play />}
          {reading.running ? 'Pause' : started ? 'Resume' : 'Start'}
        </Button>
        <Button
          variant="outline"
          className="px-3 text-sm"
          aria-label="Add one minute"
          disabled={!started || pending}
          onClick={() => act({ type: 'addTime', ms: 60_000 })}
        >
          +1
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next level"
          disabled={!started || pending || reading.level === levels.length - 1}
          onClick={() => act({ type: 'goTo', level: reading.level + 1 })}
        >
          <ChevronRight />
        </Button>
      </div>
      <Dialog
        open={asking}
        onOpenChange={setAsking}
        title="Start this game now?"
        description={
          early
            ? 'It is planned for another day. Starting now moves it to today.'
            : 'It was planned for another day. Which day goes with the results?'
        }
      >
        <div className="grid gap-2">
          <p className="mb-2 font-medium">
            Planned for <LocalTime date={tournament.startsAt} format="full" />
          </p>
          <Button size="lg" onClick={() => start(true)}>
            {early ? 'Start and move it to today' : 'Today'}
          </Button>
          {early ? (
            <Button
              size="lg"
              variant="outline"
              onClick={() => setAsking(false)}
            >
              Not yet
            </Button>
          ) : (
            <Button size="lg" variant="outline" onClick={() => start(false)}>
              The planned day
            </Button>
          )}
        </div>
      </Dialog>
    </div>
  )
}

function Totals({ page }: { page: TournamentPage }) {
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
    <ul className="rows">
      {players.map((player) => {
        const won = player.prizeCents + player.bountyCents
        const notes = [
          seatText(player),
          player.place && ordinal(player.place),
          won > 0 && formatMoney(won, currency),
          player.entries > 1 && plural(player.entries, 'entry', 'entries'),
          player.rebuys > 0 && plural(player.rebuys, 'rebuy'),
          player.addOns > 0 && 'add-on',
          player.knockouts > 0 && plural(player.knockouts, 'knockout'),
        ].filter((note) => typeof note === 'string')
        return (
          <li key={player.id} className="flex min-h-16 items-center gap-2 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{player.name}</span>
              {notes.length > 0 && (
                <span className="block text-sm text-muted-foreground">
                  {notes.map((note, index) => (
                    <Fragment key={note}>
                      {index > 0 && ' · '}
                      <span className="whitespace-nowrap">{note}</span>
                    </Fragment>
                  ))}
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
