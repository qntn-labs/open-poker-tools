import { ArrowLeftRight, Shuffle } from 'lucide-react'
import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { Dialog } from '#/components/ui/dialog'
import { useAction } from '#/hooks/use-action'
import { plural } from '#/lib/format'
import { freeSeats, groupByTable } from '#/lib/tournaments/seating'
import {
  breakTable,
  drawSeats,
  movePlayer,
} from '#/lib/tournaments/tournaments.functions'
import type { FieldPlayer, TournamentPage } from '#/lib/tournaments/view.server'

type SeatedPlayer = FieldPlayer & { table: number; seat: number }

const isSeated = (player: FieldPlayer): player is SeatedPlayer =>
  player.table !== null && player.seat !== null

export const seatText = (player: FieldPlayer) =>
  isSeated(player) && `Table ${player.table}, seat ${player.seat}`

/** Who sits where. With `onPick`, a name can be tapped to move that player. */
export function TableMap({
  players,
  onPick,
}: {
  players: FieldPlayer[]
  onPick?: (player: SeatedPlayer) => void
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {groupByTable(players.filter(isSeated)).map((group) => (
        <section key={group.table} className="panel self-start bg-card">
          <h3 className="font-title flex items-baseline justify-between border-b border-rule px-4 py-2 text-lg">
            Table {group.table}
            <span className="font-sans text-sm text-muted-foreground">
              {plural(group.players.length, 'player')}
            </span>
          </h3>
          <ol className="p-1.5">
            {group.players.map((player) => {
              const content = (
                <>
                  <span className="w-5 shrink-0 text-right text-muted-foreground tabular-nums">
                    {player.seat}
                  </span>
                  <span className="truncate font-medium">{player.name}</span>
                </>
              )
              const row =
                'flex w-full min-w-0 items-center gap-3 rounded-lg px-2.5 text-left'
              return (
                <li key={player.id}>
                  {onPick ? (
                    <button
                      type="button"
                      aria-label={`Move ${player.name}, seat ${player.seat}`}
                      className={`${row} min-h-11 hover:bg-muted`}
                      onClick={() => onPick(player)}
                    >
                      {content}
                    </button>
                  ) : (
                    <span className={`${row} py-1.5`}>{content}</span>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}

/** Drawing, moving and breaking tables, for the organizer. */
export function SeatingControls({ page }: { page: TournamentPage }) {
  const { tournament, seatingAdvice: advice } = page
  const { run, pending } = useAction()
  const [moving, setMoving] = useState<SeatedPlayer | null>(null)
  const [balancing, setBalancing] = useState(false)
  const players = page.players ?? []
  const seated = players.filter(isSeated)
  const nameOf = (id: string) =>
    players.find((player) => player.id === id)?.name ?? ''
  const draw = () => run(() => drawSeats({ data: { id: tournament.id } }))

  if (tournament.status === 'finished' || page.counts.playing < 2) return null
  if (seated.length === 0) {
    return (
      <Button
        variant="outline"
        disabled={pending}
        onClick={() => void draw()}
        className="w-full"
      >
        <Shuffle /> Draw seats
      </Button>
    )
  }

  const move = (playerId: string, table: number, seat: number) => {
    setMoving(null)
    setBalancing(false)
    void run(() => movePlayer({ data: { playerId, table, seat } }))
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      {advice?.type === 'break' && (
        <div className="panel grid gap-3 bg-primary-soft p-4">
          <p className="font-title text-xl">Break table {advice.table}</p>
          <ul className="grid gap-1">
            {advice.moves.map((seat) => (
              <li key={seat.playerId} className="flex justify-between gap-4">
                <span className="truncate font-medium">
                  {nameOf(seat.playerId)}
                </span>
                <span className="shrink-0">
                  Table {seat.table}, seat {seat.seat}
                </span>
              </li>
            ))}
          </ul>
          <Button
            disabled={pending}
            onClick={() =>
              void run(() =>
                breakTable({
                  data: { id: tournament.id, table: advice.table },
                }),
              )
            }
          >
            Move everyone
          </Button>
        </div>
      )}
      {advice?.type === 'balance' && (
        <div className="panel grid gap-3 bg-primary-soft p-4">
          <p>
            <span className="font-title block text-xl">
              Move a player to table {advice.to.table}
            </span>
            Table {advice.from} has at least two players more. Usually the
            player who is next to post the big blind moves.
          </p>
          <Button disabled={pending} onClick={() => setBalancing(true)}>
            Choose the player
          </Button>
        </div>
      )}

      <details>
        <summary className="font-title w-fit rounded-md text-lg">
          Tables
        </summary>
        <div className="mt-3 grid grid-cols-1 gap-4">
          <TableMap players={players} onPick={setMoving} />
          <ConfirmButton
            variant="outline"
            disabled={pending}
            title="Draw all seats again?"
            description="Everyone gets a new seat. The old seats cannot be brought back."
            confirm="Draw again"
            onConfirm={draw}
          >
            <Shuffle /> Draw again
          </ConfirmButton>
        </div>
      </details>

      <Dialog
        open={balancing && advice?.type === 'balance'}
        onOpenChange={setBalancing}
        title="Who moves?"
        description={
          advice?.type === 'balance'
            ? `They go to table ${advice.to.table}, seat ${advice.to.seat}.`
            : undefined
        }
      >
        <div className="grid gap-2">
          {advice?.type === 'balance' &&
            seated
              .filter((player) => player.table === advice.from)
              .toSorted((a, b) => a.seat - b.seat)
              .map((player) => (
                <Button
                  key={player.id}
                  variant="outline"
                  size="lg"
                  onClick={() =>
                    move(player.id, advice.to.table, advice.to.seat)
                  }
                >
                  <span className="truncate">{player.name}</span>
                </Button>
              ))}
        </div>
      </Dialog>

      <Dialog
        open={moving !== null}
        onOpenChange={(open) => !open && setMoving(null)}
        title={`Move ${moving?.name ?? ''}`}
        description="Choose a free seat, or swap with someone."
      >
        <div className="grid gap-5">
          {groupByTable(seated).map(({ table, players: others }) => (
            <div key={table}>
              <p className="mb-2 font-semibold">Table {table}</p>
              <div className="flex flex-wrap gap-2">
                {freeSeats(seated, table, tournament.seatsPerTable).map(
                  (seat) => (
                    <Button
                      key={seat}
                      size="icon"
                      variant="outline"
                      aria-label={`Table ${table}, seat ${seat}`}
                      onClick={() => moving && move(moving.id, table, seat)}
                    >
                      {seat}
                    </Button>
                  ),
                )}
                {others
                  .filter((player) => player.id !== moving?.id)
                  .map((player) => (
                    <Button
                      key={player.id}
                      variant="ghost"
                      aria-label={`Swap with ${player.name}`}
                      className="max-w-full border-rule"
                      onClick={() =>
                        moving && move(moving.id, table, player.seat)
                      }
                    >
                      <ArrowLeftRight />
                      <span className="truncate">{player.name}</span>
                    </Button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </Dialog>
    </div>
  )
}
