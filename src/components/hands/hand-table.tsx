import { PlayingCard } from '#/components/poker/playing-card'
import { formatChips } from '#/lib/format'
import { positions } from '#/lib/hands/engine'
import type { Hand, Table } from '#/lib/hands/engine'
import type { Card } from '#/lib/poker/cards'
import { cn } from '#/lib/utils'

/** The board, the pot and every player at one moment of a hand. */
export function HandTable({
  hand,
  table,
  turn,
  won,
}: {
  hand: Hand
  table: Table
  /** Whose turn it is. */
  turn: number | null
  /** Set at the end of the hand, when the cards that were shown turn up. */
  won: number[] | null
}) {
  const seats = positions(hand.players.length)
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex items-end justify-between gap-4">
        <div className="flex gap-1.5">
          {[0, 1, 2, 3, 4].map((place) => (
            <CardPlace key={place} card={table.board[place]} />
          ))}
        </div>
        <p className="text-right">
          <span className="block text-sm text-muted-foreground">Pot</span>
          <span className="font-hand text-2xl tabular-nums">
            {formatChips(table.pot)}
          </span>
        </p>
      </div>
      <ol className="drawn divide-y divide-rule bg-card" aria-label="Players">
        {hand.players.map((player, index) => {
          const bet = table.bets[index] ?? 0
          const prize = won?.[index] ?? 0
          const stack = table.stacks[index] ?? 0
          const out = table.folded[index]
          const cards = index === hand.hero || won ? player.cards : null
          return (
            <li
              key={seats[index]}
              aria-current={turn === index ? 'step' : undefined}
              className={cn(
                'flex min-h-14 items-center gap-3 px-3 py-1.5 first:rounded-t-[inherit] last:rounded-b-[inherit]',
                turn === index && 'bg-primary-soft',
                out && 'text-muted-foreground',
              )}
            >
              <span className="w-13 shrink-0 text-sm font-semibold">
                {seats[index]}
              </span>
              <span className="min-w-0 flex-1">
                {player.name && (
                  <span className="block truncate font-medium">
                    {player.name}
                  </span>
                )}
                <span className="block text-sm text-muted-foreground tabular-nums">
                  {out
                    ? 'Folded'
                    : stack === 0 && !won
                      ? 'All-in'
                      : formatChips(stack + prize)}
                </span>
              </span>
              {prize > 0 ? (
                <span className="font-hand text-lg text-primary tabular-nums">
                  +{formatChips(prize)}
                </span>
              ) : (
                bet > 0 &&
                !won && (
                  <span className="font-hand text-lg tabular-nums">
                    <span className="sr-only">Bet </span>
                    {formatChips(bet)}
                  </span>
                )
              )}
              {cards && (
                <span
                  className={cn('flex shrink-0 gap-1', out && 'opacity-50')}
                >
                  {cards.map((card) => (
                    <PlayingCard key={card} card={card} className="w-8" />
                  ))}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function CardPlace({ card }: { card: Card | undefined }) {
  return card === undefined ? (
    <span
      aria-hidden
      className="aspect-[280/401] w-11 rounded-md border-2 border-dashed border-rule sm:w-14"
    />
  ) : (
    <PlayingCard card={card} className="w-11 sm:w-14" />
  )
}
