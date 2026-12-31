import type { CSSProperties } from 'react'
import { cardCode, cardName } from '#/lib/poker/cards'
import type { Card } from '#/lib/poker/cards'
import { cn } from '#/lib/utils'

export function PlayingCard({
  card,
  className,
  style,
}: {
  card: Card
  className?: string
  style?: CSSProperties
}) {
  return (
    <img
      src={`/cards/${cardCode(card).toLowerCase()}.webp`}
      alt={cardName(card)}
      width={280}
      height={401}
      draggable={false}
      style={style}
      className={cn('h-auto w-16 select-none', className)}
    />
  )
}
