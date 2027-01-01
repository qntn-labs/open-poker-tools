import type { Card } from './cards'

export const HAND_NAMES = [
  'High card',
  'Pair',
  'Two pair',
  'Three of a kind',
  'Straight',
  'Flush',
  'Full house',
  'Four of a kind',
  'Straight flush',
] as const

// Each table is indexed by a 13 bit mask of ranks, lowest bit for a two.
const SIZE = 1 << 13
const COUNT = new Uint8Array(SIZE)
/** The rank of the highest bit. */
const HIGH = new Uint8Array(SIZE)
/** The mask with only its five highest bits. */
const TOP5 = new Uint16Array(SIZE)
/** The top rank of the best straight plus one, or 0 without a straight. */
const STRAIGHT = new Uint8Array(SIZE)

for (let mask = 1; mask < SIZE; mask += 1) {
  COUNT[mask] = (COUNT[mask >> 1] ?? 0) + (mask & 1)
  HIGH[mask] = 31 - Math.clz32(mask)
  let top = mask
  while ((COUNT[top] ?? 0) > 5) top &= top - 1
  TOP5[mask] = top
  // The ace also counts below the two.
  const withLowAce = (mask << 1) | (mask >> 12)
  for (let high = 12; high >= 3; high -= 1) {
    if (((withLowAce >> (high - 3)) & 0b11111) === 0b11111) {
      STRAIGHT[mask] = high + 1
      break
    }
  }
}

const bit = (rank: number) => 1 << rank
const high = (mask: number) => HIGH[mask] as number

/**
 * Scores the best five card hand in 5 to 7 cards. A higher score wins and
 * equal scores split the pot. Each argument holds the ranks of one suit.
 */
export function evaluateSuits(s: number, h: number, d: number, c: number) {
  const flush =
    (COUNT[s] as number) >= 5
      ? s
      : (COUNT[h] as number) >= 5
        ? h
        : (COUNT[d] as number) >= 5
          ? d
          : (COUNT[c] as number) >= 5
            ? c
            : 0
  if (flush && STRAIGHT[flush]) return score(8, STRAIGHT[flush], 0)

  const all = s | h | d | c
  const two = (s & h) | (s & d) | (s & c) | (h & d) | (h & c) | (d & c)
  if (two === 0) {
    if (flush) return score(5, 0, TOP5[flush] as number)
    if (STRAIGHT[all]) return score(4, STRAIGHT[all], 0)
    return score(0, 0, TOP5[all] as number)
  }

  const four = s & h & d & c
  if (four) return score(7, four, bit(high(all ^ four)))

  const three = (s & h & d) | (s & h & c) | (s & d & c) | (h & d & c)
  if (three) {
    const trips = bit(high(three))
    const pairs = two ^ trips
    if (pairs) return score(6, trips, bit(high(pairs)))
    if (flush) return score(5, 0, TOP5[flush] as number)
    if (STRAIGHT[all]) return score(4, STRAIGHT[all], 0)
    return score(3, trips, topBits(all ^ trips, 2))
  }

  if (flush) return score(5, 0, TOP5[flush] as number)
  if (STRAIGHT[all]) return score(4, STRAIGHT[all], 0)
  if ((COUNT[two] as number) >= 2) {
    const pairs = topBits(two, 2)
    return score(2, pairs, bit(high(all ^ pairs)))
  }
  return score(1, two, topBits(all ^ two, 3))
}

function topBits(mask: number, keep: number) {
  let top = mask
  while ((COUNT[top] as number) > keep) top &= top - 1
  return top
}

function score(category: number, main: number, kickers: number) {
  return (category << 26) | (main << 13) | kickers
}

export function evaluate(cards: Card[]) {
  const suits: [number, number, number, number] = [0, 0, 0, 0]
  for (const card of cards) {
    suits[Math.floor(card / 13) as 0 | 1 | 2 | 3] |= bit(card % 13)
  }
  return evaluateSuits(...suits)
}

export function handName(value: number) {
  return HAND_NAMES[value >> 26] ?? 'High card'
}
