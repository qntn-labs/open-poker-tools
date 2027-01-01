import { useNavigate } from '@tanstack/react-router'
import { Undo2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PageHeader, useViewer } from '#/components/layout/app-shell'
import { CardPicker } from '#/components/poker/card-picker'
import { PlayingCard } from '#/components/poker/playing-card'
import { Button } from '#/components/ui/button'
import { TextAreaField, TextField } from '#/components/ui/field'
import { useAction } from '#/hooks/use-action'
import { useHydrated } from '#/hooks/use-hydrated'
import { formatChips } from '#/lib/format'
import {
  defaultTitle,
  playerName,
  replay,
  splitPots,
  STREETS,
  undo,
} from '#/lib/hands/engine'
import type { Hand, HandAction, Table, Turn } from '#/lib/hands/engine'
import { saveHand } from '#/lib/hands/hands.functions'
import { EMPTY_SETUP, parseDraft } from '#/lib/hands/setup'
import type { Draft } from '#/lib/hands/setup'
import type { Card } from '#/lib/poker/cards'
import { formText } from '#/lib/utils'
import { HandSetup } from './hand-setup'
import { HandTable } from './hand-table'

export function RecordHandPage() {
  const viewer = useViewer()
  // The unfinished hand is only on this phone, so the server cannot draw it.
  const hydrated = useHydrated()
  return hydrated && viewer ? (
    <Recorder name={viewer.username} storageKey={`hand-draft:${viewer.id}`} />
  ) : (
    <PageHeader title="Record a hand" />
  )
}

function Recorder({ name, storageKey }: { name: string; storageKey: string }) {
  const [draft, setDraft] = useState<Draft>(
    () =>
      parseDraft(localStorage.getItem(storageKey)) ?? {
        setup: EMPTY_SETUP,
        hand: null,
      },
  )
  const navigate = useNavigate()
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(draft))
  }, [draft, storageKey])

  const { setup, hand } = draft
  const setHand = (next: Hand | null) => setDraft({ setup, hand: next })

  if (!hand)
    return (
      <>
        <PageHeader
          title="Record a hand"
          intro="Set the table, then tap what everyone did. You can undo every step."
        />
        <HandSetup
          setup={setup}
          heroName={name}
          onChange={(next) => setDraft({ setup: next, hand: null })}
          onStart={setHand}
        />
      </>
    )

  const { steps } = replay(hand)
  return (
    <>
      <PageHeader title="Record a hand">
        <Button
          variant="outline"
          onClick={() => setHand(steps.length === 1 ? null : undo(hand))}
        >
          <Undo2 /> {steps.length === 1 ? 'Change the table' : 'Undo'}
        </Button>
      </PageHeader>
      <Play
        hand={hand}
        onChange={setHand}
        onSaved={async (id) => {
          // The table stays filled in for the next hand, without the cards.
          localStorage.setItem(
            storageKey,
            JSON.stringify({ setup: { ...setup, cards: [] }, hand: null }),
          )
          await navigate({ to: '/hands/$id', params: { id } })
        }}
      />
    </>
  )
}

function Play({
  hand,
  onChange,
  onSaved,
}: {
  hand: Hand
  onChange: (hand: Hand) => void
  onSaved: (id: string) => Promise<void>
}) {
  const { steps, next } = replay(hand)
  const last = steps.at(-1)
  if (!last) return null
  const { table } = last
  const used = new Set<Card>([
    ...hand.board,
    ...hand.players.flatMap((player) => player.cards ?? []),
  ])
  const show = (player: number, shown: { cards: Card[] } | { mucked: true }) =>
    onChange({
      ...hand,
      players: hand.players.map((old, index) =>
        index === player ? { ...old, ...shown } : old,
      ),
    })

  function controls() {
    if (next.type === 'act')
      return (
        <Actions
          key={hand.actions.length}
          hand={hand}
          table={table}
          turn={next}
          said={
            last && last.player !== null
              ? `${playerName(hand, last.player)} ${last.text}`
              : null
          }
          onAct={(action) =>
            onChange({ ...hand, actions: [...hand.actions, action] })
          }
        />
      )
    if (next.type === 'board')
      return (
        <PickCards
          key={`board-${hand.board.length}`}
          label={`Deal the ${STREETS[table.street + 1]?.toLowerCase()}`}
          count={next.cards}
          used={used}
          onDone={(cards) =>
            onChange({ ...hand, board: [...hand.board, ...cards] })
          }
        />
      )
    if (next.type === 'showdown') {
      const player = next.players.find((index) => {
        const seat = hand.players[index]
        return seat && !seat.cards && !seat.mucked
      })
      if (player === undefined) return null
      // Someone has to win each pot, so the last one left in it must show.
      const canMuck = splitPots(table)
        .filter((pot) => pot.players.includes(player))
        .every((pot) =>
          pot.players.some(
            (other) => other !== player && !hand.players[other]?.mucked,
          ),
        )
      return (
        <PickCards
          key={`player-${player}`}
          label={`What did ${playerName(hand, player)} show?`}
          count={2}
          used={used}
          onDone={(cards) => show(player, { cards })}
        >
          {canMuck && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => show(player, { mucked: true })}
            >
              Nothing
            </Button>
          )}
        </PickCards>
      )
    }
    return <SaveForm hand={hand} won={next.won} onSaved={onSaved} />
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
      <HandTable
        hand={hand}
        table={table}
        turn={next.type === 'act' ? next.player : null}
        won={next.type === 'done' ? next.won : null}
      />
      {controls()}
    </div>
  )
}

function Actions({
  hand,
  table,
  turn,
  said,
  onAct,
}: {
  hand: Hand
  table: Table
  turn: Turn
  /** What the player before did. */
  said: string | null
  onAct: (action: HandAction) => void
}) {
  const { raise, toCall, player } = turn
  const [amount, setAmount] = useState(String(raise?.min ?? ''))
  const to = Number(amount)
  const allowed =
    raise && Number.isInteger(to) && to >= raise.min && to <= raise.max
  const current = toCall + (table.bets[player] ?? 0)

  /** A raise by a share of the pot, as it is after calling. */
  const ofPot = (share: number) =>
    raise
      ? Math.min(
          raise.max,
          Math.max(
            raise.min,
            current + Math.round((table.pot + toCall) * share),
          ),
        )
      : 0
  const sizes = raise
    ? [
        { label: 'Smallest', to: raise.min },
        { label: '½ pot', to: ofPot(0.5) },
        { label: 'Pot', to: ofPot(1) },
        { label: 'All-in', to: raise.max },
      ]
    : []

  return (
    <section
      aria-label="What happens next"
      className="thumb-bar grid gap-3 lg:static lg:mx-0 lg:border-0 lg:p-0"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-title truncate text-xl">
          {playerName(hand, player)}?
        </h2>
        <output className="truncate text-sm text-muted-foreground">
          {said}
        </output>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          disabled={toCall === 0}
          onClick={() => onAct({ type: 'fold' })}
        >
          Fold
        </Button>
        <Button onClick={() => onAct({ type: 'call' })}>
          {toCall === 0 ? 'Check' : `Call ${formatChips(toCall)}`}
        </Button>
      </div>
      {raise && (
        <>
          <div className="grid grid-cols-4 gap-2">
            {sizes.map((size) => (
              <Button
                key={size.label}
                size="sm"
                variant="outline"
                className="px-1"
                aria-pressed={to === size.to}
                onClick={() => setAmount(String(size.to))}
              >
                {size.label}
              </Button>
            ))}
          </div>
          <form
            className="grid grid-cols-2 items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (allowed) onAct({ type: 'raise', to })
            }}
          >
            <TextField
              label={`${formatChips(raise.min)} to ${formatChips(raise.max)}`}
              inputMode="numeric"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            <Button type="submit" variant="outline" disabled={!allowed}>
              {current === 0 ? 'Bet' : 'Raise to'}{' '}
              {allowed ? formatChips(to) : ''}
            </Button>
          </form>
        </>
      )}
    </section>
  )
}

function PickCards({
  label,
  count,
  used,
  onDone,
  children,
}: {
  label: string
  count: number
  used: Set<Card>
  onDone: (cards: Card[]) => void
  children?: React.ReactNode
}) {
  const [picked, setPicked] = useState<Card[]>([])
  return (
    <CardPicker
      used={new Set([...used, ...picked])}
      onTap={(card) => {
        const cards = [...picked, card]
        if (cards.length === count) onDone(cards)
        else setPicked(cards)
      }}
    >
      <div className="flex min-h-12 items-center gap-2">
        <h2 className="font-title min-w-0 flex-1 text-xl">{label}</h2>
        {picked.map((card) => (
          <button
            key={card}
            type="button"
            title="Take back"
            onClick={() => setPicked(picked.filter((other) => other !== card))}
          >
            <PlayingCard card={card} className="w-8" />
          </button>
        ))}
        {children}
      </div>
    </CardPicker>
  )
}

function SaveForm({
  hand,
  won,
  onSaved,
}: {
  hand: Hand
  won: number[]
  onSaved: (id: string) => Promise<void>
}) {
  const { run, pending } = useAction()
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const data = {
          hand,
          title: formText(form, 'title'),
          note: formText(form, 'note'),
        }
        void run(async () => {
          const { id } = await saveHand({ data })
          await onSaved(id)
        }, 'Hand saved')
      }}
    >
      <h2 className="font-title text-xl">
        {won
          .flatMap((chips, player) =>
            chips > 0
              ? `${playerName(hand, player)} gets ${formatChips(chips)}`
              : [],
          )
          .join(', ')}
      </h2>
      <TextField
        label="Title"
        name="title"
        required
        maxLength={80}
        defaultValue={defaultTitle(hand)}
      />
      <TextAreaField
        label="Note"
        name="note"
        maxLength={2000}
        placeholder="What were you thinking?"
      />
      <Button type="submit" size="lg" disabled={pending}>
        Save the hand
      </Button>
    </form>
  )
}
