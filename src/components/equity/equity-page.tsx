import { Plus, RotateCcw, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { PageHeader } from '#/components/layout/app-shell'
import { PlayingCard } from '#/components/poker/playing-card'
import { Button } from '#/components/ui/button'
import { useEquity } from '#/hooks/use-equity'
import { cardName, RANKS } from '#/lib/poker/cards'
import type { Card } from '#/lib/poker/cards'
import { evaluate, handName } from '#/lib/poker/evaluate'
import { cn } from '#/lib/utils'

const MAX_PLAYERS = 8
const SUIT_NAMES = [
  ['♠', 'Spades'],
  ['♥', 'Hearts'],
  ['♦', 'Diamonds'],
  ['♣', 'Clubs'],
] as const
const BOARD = 'board'

/** Which empty place the next tapped card goes to. */
type Slot = { hand: number | typeof BOARD; index: number }
type Cards = Array<Card | null>
type Deal = { hands: Cards[]; board: Cards }

const START: Deal = {
  hands: [
    [null, null],
    [null, null],
  ],
  board: [null, null, null, null, null],
}

const isCard = (card: Card | null): card is Card => card !== null
const percent = (share: number) => `${(share * 100).toFixed(1)}%`

/** The next empty place: the rest of this hand, the other hands, the board. */
function nextSlot(deal: Deal, after: Slot): Slot | null {
  const slots: Slot[] = [
    ...deal.hands.flatMap((hand, player) =>
      hand.map((_, index) => ({ hand: player, index })),
    ),
    ...deal.board.map((_, index) => ({ hand: BOARD, index }) as const),
  ]
  const at = slots.findIndex(
    (slot) => slot.hand === after.hand && slot.index === after.index,
  )
  const empty = (slot: Slot) =>
    (slot.hand === BOARD ? deal.board : deal.hands[slot.hand])?.[slot.index] ===
    null
  return [...slots.slice(at + 1), ...slots.slice(0, at)].find(empty) ?? null
}

function place(deal: Deal, slot: Slot, card: Card | null): Deal {
  const put = (cards: Cards) =>
    cards.map((old, index) => (index === slot.index ? card : old))
  return slot.hand === BOARD
    ? { ...deal, board: put(deal.board) }
    : {
        ...deal,
        hands: deal.hands.map((hand, player) =>
          player === slot.hand ? put(hand) : hand,
        ),
      }
}

export function EquityPage() {
  const [deal, setDeal] = useState(START)
  const [slot, setSlot] = useState<Slot | null>({ hand: 0, index: 0 })
  const board = deal.board.filter(isCard)
  const used = new Set([...deal.hands.flat(), ...deal.board].filter(isCard))

  const halfHand = deal.hands.some((hand) => hand.filter(isCard).length === 1)
  const input = useMemo(() => {
    const hands = deal.hands.map((hand) => hand.filter(isCard))
    const ready =
      hands.every((hand) => hand.length !== 1) &&
      hands.some((hand) => hand.length === 2)
    return ready ? { hands, board: deal.board.filter(isCard) } : null
  }, [deal])
  const result = useEquity(input)

  function tap(card: Card) {
    if (!slot) return
    const next = place(deal, slot, card)
    setDeal(next)
    setSlot(nextSlot(next, slot))
  }
  function open(target: Slot) {
    setDeal(place(deal, target, null))
    setSlot(target)
  }
  const cardSlot = (target: Slot, card: Card | null, label: string) => {
    const active = slot?.hand === target.hand && slot.index === target.index
    return (
      <button
        key={target.index}
        type="button"
        aria-label={
          card === null
            ? `${label}, card ${target.index + 1}, empty`
            : `Take back the ${cardName(card)}`
        }
        aria-pressed={active}
        onClick={() => open(target)}
        className={cn(
          'aspect-[280/401] w-14 shrink-0 rounded-lg sm:w-16',
          card === null && 'border-2 border-dashed border-outline/50',
          active && 'border-3 border-solid border-primary bg-primary-soft',
        )}
      >
        {card !== null && <PlayingCard card={card} className="w-full" />}
      </button>
    )
  }

  return (
    <>
      <PageHeader
        title="Equity calculator"
        intro="Tap cards to deal them. Leave a hand empty for an unknown player."
      >
        <Button
          variant="outline"
          onClick={() => {
            setDeal(START)
            setSlot({ hand: 0, index: 0 })
          }}
        >
          <RotateCcw /> Start over
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
        <div className="grid gap-6">
          <section>
            <h2 className="mb-2 font-semibold">Board</h2>
            <div className="flex gap-1.5">
              {deal.board.map((card, index) =>
                cardSlot({ hand: BOARD, index }, card, 'Board'),
              )}
            </div>
          </section>
          <section aria-label="Hands">
            <ol className="drawn divide-y divide-rule bg-card">
              {deal.hands.map((hand, player) => {
                const share = result?.players[player]
                const held = hand.filter(isCard)
                const made =
                  held.length === 2 && board.length >= 3
                    ? handName(evaluate([...held, ...board]))
                    : null
                return (
                  // oxlint-disable-next-line react/no-array-index-key -- seats have no other identity
                  <li key={player} className="flex items-center gap-4 p-3">
                    <div className="flex gap-1.5">
                      {hand.map((card, index) =>
                        cardSlot(
                          { hand: player, index },
                          card,
                          `Hand ${player + 1}`,
                        ),
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-hand text-2xl tabular-nums sm:text-3xl">
                        {share ? percent(share.equity) : '–'}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {made ?? (held.length === 0 ? 'Unknown hand' : null)}
                        {share && share.tie >= 0.0005 && (
                          <span className="block">
                            Ties {percent(share.tie)}
                          </span>
                        )}
                      </p>
                      <div
                        aria-hidden
                        className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
                      >
                        <div
                          className="h-full bg-primary transition-[width] duration-300"
                          style={{ width: percent(share?.equity ?? 0) }}
                        />
                      </div>
                    </div>
                    {deal.hands.length > 2 && (
                      <button
                        type="button"
                        aria-label={`Remove hand ${player + 1}`}
                        className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
                        onClick={() => {
                          setDeal({
                            ...deal,
                            hands: deal.hands.filter((_, i) => i !== player),
                          })
                          setSlot(null)
                        }}
                      >
                        <X className="size-5" />
                      </button>
                    )}
                  </li>
                )
              })}
            </ol>
            {deal.hands.length < MAX_PLAYERS && (
              <Button
                variant="outline"
                className="mt-3"
                onClick={() => {
                  setDeal({ ...deal, hands: [...deal.hands, [null, null]] })
                  setSlot({ hand: deal.hands.length, index: 0 })
                }}
              >
                <Plus /> Add a hand
              </Button>
            )}
            <output className="mt-3 block text-muted-foreground">
              {result
                ? result.exact
                  ? `Exact: all ${result.boards.toLocaleString('en')} run-outs compared.`
                  : `Estimated from ${result.boards.toLocaleString('en')} random deals, within about 0.2 points.`
                : input
                  ? 'Working it out…'
                  : halfHand
                    ? 'Every hand needs two cards, or none.'
                    : 'Deal at least one hand to see the odds.'}
            </output>
          </section>
        </div>

        {slot && <CardPicker used={used} onTap={tap} />}
      </div>
    </>
  )
}

/** Phones show one suit at a time, so the picker stays under the thumb. */
function CardPicker({
  used,
  onTap,
}: {
  used: Set<Card>
  onTap: (card: Card) => void
}) {
  const [suit, setSuit] = useState(0)
  const ranks = Array.from(RANKS, (_, rank) => rank).toReversed()
  return (
    <section
      aria-label="Cards"
      className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] -mx-4 grid gap-3 border-t-2 border-outline bg-background px-4 py-3 md:bottom-0 lg:top-4 lg:mx-0 lg:border-0 lg:p-0"
    >
      <div className="grid grid-cols-4 gap-1 lg:hidden">
        {SUIT_NAMES.map(([symbol, name], index) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            aria-pressed={index === suit}
            onClick={() => setSuit(index)}
            className={cn(
              'rounded-lg border-2 border-transparent py-1 text-2xl leading-none',
              index === 1 || index === 2 ? 'text-danger' : 'text-foreground',
              index === suit && 'border-outline bg-card',
            )}
          >
            {symbol}
          </button>
        ))}
      </div>
      {SUIT_NAMES.map(([, name], row) => (
        <div
          key={name}
          className={cn(
            'grid grid-cols-7 gap-1',
            row !== suit && 'max-lg:hidden',
          )}
        >
          {ranks.map((rank) => {
            const card = row * 13 + rank
            const taken = used.has(card)
            return (
              <button
                key={rank}
                type="button"
                aria-label={cardName(card)}
                disabled={taken}
                onClick={() => onTap(card)}
                className={cn(
                  'rounded-md transition-transform enabled:hover:-translate-y-0.5',
                  taken && 'opacity-20',
                )}
              >
                <PlayingCard card={card} className="w-full" />
              </button>
            )
          })}
        </div>
      ))}
    </section>
  )
}
