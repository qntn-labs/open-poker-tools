import { Ellipsis, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { Dialog } from '#/components/ui/dialog'
import { SelectField } from '#/components/ui/field'
import { useAction } from '#/hooks/use-action'
import { ordinal } from '#/lib/format'
import {
  isFinal,
  moveKnockout,
  possibleHitters,
} from '#/lib/tournaments/knockouts'
import type { Knockout } from '#/lib/tournaments/knockouts'
import {
  correctKnockout,
  undoBuyChips,
  undoElimination,
} from '#/lib/tournaments/tournaments.functions'
import type { FieldPlayer, TournamentPage } from '#/lib/tournaments/view.server'

/** A player and one of their entries. Unlike its id, it survives a move. */
export type KnockoutKey = Pick<Knockout, 'playerId' | 'entry'>

const nameOf = (players: FieldPlayer[], id: string | null) =>
  players.find((player) => player.id === id)?.name

/** "by Ana", for the notes of someone who is out. */
export function knockedOutBy(
  page: TournamentPage,
  { playerId, entry }: KnockoutKey,
) {
  const row = page.knockouts.find(
    (other) => other.playerId === playerId && other.entry === entry,
  )
  const name = nameOf(page.players ?? [], row?.byPlayerId ?? null)
  return name ? `by ${name}` : null
}

export function CorrectButton({
  name,
  disabled,
  onClick,
}: {
  name: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Correct ${name}`}
      disabled={disabled}
      onClick={onClick}
    >
      <Ellipsis />
    </Button>
  )
}

/** Knockouts that decided no place, because the player bought back in. */
export function BoughtBackIn({
  page,
  disabled,
  onCorrect,
}: {
  page: TournamentPage
  disabled: boolean
  onCorrect: (key: KnockoutKey) => void
}) {
  const players = page.players ?? []
  const rows = page.knockouts.filter((row) => !isFinal(players, row))
  if (rows.length === 0) return null
  return (
    <div className="mt-5">
      <h3 className="text-sm font-semibold">Bought back in</h3>
      <ul className="rows">
        {rows.toReversed().map((row) => {
          const name = nameOf(players, row.playerId) ?? ''
          return (
            <li key={row.id} className="flex min-h-16 items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{name}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {['Out', knockedOutBy(page, row), `on entry ${row.entry}`]
                    .filter(Boolean)
                    .join(' ')}
                </span>
              </span>
              <CorrectButton
                name={`entry ${row.entry} of ${name}`}
                disabled={disabled}
                onClick={() => onCorrect(row)}
              />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Puts right who did a knockout, when it happened, or that it happened. */
export function CorrectKnockout({
  page,
  selected,
  onClose,
}: {
  page: TournamentPage
  selected: KnockoutKey | null
  onClose: () => void
}) {
  const { run, pending } = useAction()
  const { id, status } = page.tournament
  const players = page.players ?? []
  // Still shown while the dialog slides away.
  const [shown, setShown] = useState(selected)
  if (selected && selected !== shown) setShown(selected)
  const index = page.knockouts.findIndex(
    (row) => row.playerId === shown?.playerId && row.entry === shown.entry,
  )
  const row = page.knockouts[index]
  const player = players.find((other) => other.id === row?.playerId)
  const final = row !== undefined && isFinal(players, row)
  const moves = (['later', 'earlier'] as const).flatMap((move) => {
    if (!row || !moveKnockout(players, page.knockouts, row.id, move)) return []
    const place = (player?.place ?? 0) + (move === 'later' ? -1 : 1)
    const other = players.find((one) => one.place === place)
    return other ? [{ move, name: other.name }] : []
  })
  const correct = (
    change: Parameters<typeof correctKnockout>[0]['data']['change'],
  ) => {
    if (!row) return
    void run(() =>
      correctKnockout({ data: { id, eliminationId: row.id, change } }),
    )
  }

  return (
    <Dialog
      open={selected !== null && row !== undefined}
      onOpenChange={(open) => !open && onClose()}
      title={player?.name ?? ''}
      description={
        final && player?.place
          ? `Out in ${ordinal(player.place)} place`
          : row && `Entry ${row.entry}, before buying back in`
      }
    >
      {row && player && (
        <div className="grid grid-cols-1 gap-5">
          <SelectField
            label="Knocked out by"
            value={row.byPlayerId ?? ''}
            disabled={pending}
            onChange={(event) =>
              correct({ byPlayerId: event.target.value || null })
            }
          >
            <option value="">Nobody in particular</option>
            {possibleHitters(players, page.knockouts, index).map((other) => (
              <option key={other.id} value={other.id}>
                {other.name}
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-1 gap-2">
            {moves.map(({ move, name }) => (
              <Button
                key={move}
                variant="outline"
                size="lg"
                disabled={pending}
                onClick={() => correct({ move })}
              >
                <span className="truncate">
                  Went out {move === 'later' ? 'after' : 'before'} {name}
                </span>
              </Button>
            ))}
            {status === 'running' && final && player.lastPurchase && (
              <Button
                variant="outline"
                size="lg"
                disabled={pending}
                onClick={() => {
                  const purchaseId = player.lastPurchase?.id
                  if (purchaseId === undefined) return
                  void run(() =>
                    undoBuyChips({
                      data: { playerId: player.id, purchaseId },
                    }),
                  )
                }}
              >
                <Undo2 />
                Undo the{' '}
                {player.lastPurchase.kind === 'rebuy' ? 'last rebuy' : 'add-on'}
              </Button>
            )}
            {status === 'running' && final && (
              <Button
                variant="outline"
                size="lg"
                disabled={pending}
                onClick={() => {
                  onClose()
                  void run(() =>
                    undoElimination({ data: { id, eliminationId: row.id } }),
                  )
                }}
              >
                <Undo2 />
                Not out, back in play
              </Button>
            )}
          </div>
        </div>
      )}
    </Dialog>
  )
}
