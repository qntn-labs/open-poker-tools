import { useState } from 'react'
import type { ReactNode } from 'react'
import { PlayingCard } from '#/components/poker/playing-card'
import { cardName, RANKS } from '#/lib/poker/cards'
import type { Card } from '#/lib/poker/cards'
import { cn } from '#/lib/utils'

const SUIT_NAMES = [
  ['♠', 'Spades'],
  ['♥', 'Hearts'],
  ['♦', 'Diamonds'],
  ['♣', 'Clubs'],
] as const

/** Phones show one suit at a time, so the picker stays under the thumb. */
export function CardPicker({
  used,
  onTap,
  children,
}: {
  used: Set<Card>
  onTap: (card: Card) => void
  /** What the cards are for, above them. */
  children?: ReactNode
}) {
  const [suit, setSuit] = useState(0)
  const ranks = Array.from(RANKS, (_, rank) => rank).toReversed()
  return (
    <section
      aria-label="Cards"
      className="thumb-bar grid gap-3 lg:top-4 lg:mx-0 lg:border-0 lg:p-0"
    >
      {children}
      <div className="grid grid-cols-4 gap-1 lg:hidden">
        {SUIT_NAMES.map(([symbol, name], index) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            aria-pressed={index === suit}
            onClick={() => setSuit(index)}
            className={cn(
              'rounded-lg border border-transparent py-1 text-2xl leading-none',
              index === 1 || index === 2 ? 'text-danger' : 'text-foreground',
              index === suit && 'border-primary bg-primary-soft',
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
