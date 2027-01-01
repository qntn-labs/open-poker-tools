import type { CSSProperties } from 'react'
import { cardCode, cardName } from '#/lib/poker/cards'
import type { Card } from '#/lib/poker/cards'
import { cn } from '#/lib/utils'

/** Each suit, drawn in a 24 by 24 box. */
const SUITS: Record<string, string> = {
  s: 'M12 1.5C9 6 3 9 3 14a4.6 4.6 0 0 0 7.9 3.2c-.2 2.3-.9 3.8-2.4 5.3h7c-1.5-1.5-2.2-3-2.4-5.3A4.6 4.6 0 0 0 21 14c0-5-6-8-9-12.5Z',
  h: 'M12 22C9 18 2.5 14 2.5 8.3A5.1 5.1 0 0 1 12 5.8a5.1 5.1 0 0 1 9.5 2.5C21.5 14 15 18 12 22Z',
  d: 'M12 1.5 20 12l-8 10.5L4 12Z',
  c: 'M12 1.5a4.7 4.7 0 0 0-3.9 7.4 4.7 4.7 0 1 0 2.9 7.7c-.2 2.5-1 4.2-2.5 5.9h7c-1.5-1.7-2.3-3.4-2.5-5.9a4.7 4.7 0 1 0 2.9-7.7A4.7 4.7 0 0 0 12 1.5Z',
}

/** White in dark mode too, like the cards on the table. */
export function PlayingCard({
  card,
  className,
  style,
}: {
  card: Card
  className?: string
  style?: CSSProperties
}) {
  const [rank, suit = 's'] = cardCode(card)
  const red = suit === 'h' || suit === 'd'
  return (
    <svg
      role="img"
      aria-label={cardName(card)}
      viewBox="0 0 50 70"
      style={style}
      className={cn('block h-auto w-16 select-none', className)}
    >
      <rect
        x="0.75"
        y="0.75"
        width="48.5"
        height="68.5"
        rx="5"
        fill="#fff"
        stroke="#b9bdc6"
        strokeWidth="1.5"
      />
      <g fill={red ? '#c41226' : '#17181b'}>
        <text
          x="25"
          y="34"
          textAnchor="middle"
          fontSize="33"
          fontWeight="600"
          letterSpacing={rank === 'T' ? -2 : 0}
        >
          {rank === 'T' ? '10' : rank}
        </text>
        <path d={SUITS[suit]} transform="translate(13 40)" />
      </g>
    </svg>
  )
}
