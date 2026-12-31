export const RANKS = '23456789TJQKA'
const SUITS = 'shdc'

/** 0 to 51: the suit is the card divided by 13, the rank is the remainder. */
export type Card = number

const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs']
const RANK_NAMES: Record<string, string> = {
  T: '10',
  J: 'Jack',
  Q: 'Queen',
  K: 'King',
  A: 'Ace',
}

export const DECK: Card[] = Array.from({ length: 52 }, (_, card) => card)

/** Two letters, such as "As" or "Td". */
export function cardCode(card: Card) {
  return `${RANKS[card % 13]}${SUITS[Math.floor(card / 13)]}`
}

export function parseCard(code: string): Card | null {
  const rank = RANKS.indexOf(code.charAt(0).toUpperCase())
  const suit = SUITS.indexOf(code.charAt(1).toLowerCase())
  if (code.length !== 2 || rank < 0 || suit < 0) return null
  return suit * 13 + rank
}

/** "AsKd" to cards. Null when a card is unknown or used twice. */
export function parseCards(codes: string): Card[] | null {
  const cards = (codes.match(/../g) ?? []).map(parseCard)
  if (codes.length % 2 !== 0 || cards.includes(null)) return null
  return new Set(cards).size === cards.length ? (cards as Card[]) : null
}

export function cardName(card: Card) {
  const rank = RANKS[card % 13] ?? ''
  return `${RANK_NAMES[rank] ?? rank} of ${SUIT_NAMES[Math.floor(card / 13)]}`
}
