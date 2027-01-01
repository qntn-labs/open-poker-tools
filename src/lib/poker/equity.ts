import { DECK } from './cards'
import type { Card } from './cards'
import { evaluateSuits } from './evaluate'

export type EquityInput = {
  /** Two cards for each player, or none for an unknown hand. */
  hands: Card[][]
  /** 0 to 5 cards. */
  board: Card[]
}

export type EquityResult = {
  players: Array<{ win: number; tie: number; equity: number }>
  /** How many run-outs were compared. */
  boards: number
  /** True when every possible run-out was compared, not a sample. */
  exact: boolean
}

const SAMPLES = 400_000
/** Above this many run-outs a sample is used instead. */
const MAX_EXACT = 2_000_000

const POPULATION = 52
const SUIT = Uint8Array.from(DECK, (card) => Math.floor(card / 13))
const BIT = Uint16Array.from(DECK, (card) => 1 << (card % 13))

function combinations(n: number, k: number) {
  let total = 1
  for (let i = 0; i < k; i += 1) total = (total * (n - i)) / (i + 1)
  return Math.round(total)
}

export function calculateEquity(
  { hands, board }: EquityInput,
  random: () => number = Math.random,
): EquityResult {
  const used = [...hands.flat(), ...board]
  if (
    hands.length < 2 ||
    board.length > 5 ||
    hands.some((hand) => hand.length !== 0 && hand.length !== 2) ||
    new Set(used).size !== used.length ||
    used.length + (hands.length * 2 + 5 - used.length) > POPULATION
  ) {
    throw new Error('Not a valid deal')
  }

  const count = hands.length
  const deck = DECK.filter((card) => !used.includes(card))
  const missing = 5 - board.length
  const wins = new Float64Array(count)
  const ties = new Float64Array(count)
  const shares = new Float64Array(count)
  const scores = new Int32Array(count)
  let boards = 0

  // One rank mask per suit for the board, then for each player.
  const table = new Uint16Array(4)
  const held = new Uint16Array(count * 4)
  const add = (masks: Uint16Array, offset: number, card: number) => {
    const index = offset + (SUIT[card] as number)
    masks[index] = (masks[index] as number) | (BIT[card] as number)
  }
  const remove = (masks: Uint16Array, offset: number, card: number) => {
    const index = offset + (SUIT[card] as number)
    masks[index] = (masks[index] as number) & ~(BIT[card] as number)
  }
  for (const card of board) add(table, 0, card)
  hands.forEach((hand, player) => {
    for (const card of hand) add(held, player * 4, card)
  })

  const compare = () => {
    const s = table[0] as number
    const h = table[1] as number
    const d = table[2] as number
    const c = table[3] as number
    let best = -1
    let winners = 0
    for (let player = 0; player < count; player += 1) {
      const at = player * 4
      const value = evaluateSuits(
        s | (held[at] as number),
        h | (held[at + 1] as number),
        d | (held[at + 2] as number),
        c | (held[at + 3] as number),
      )
      scores[player] = value
      if (value > best) {
        best = value
        winners = 1
      } else if (value === best) winners += 1
    }
    for (let player = 0; player < count; player += 1) {
      if (scores[player] !== best) continue
      const tally = winners === 1 ? wins : ties
      tally[player] = (tally[player] as number) + 1
      shares[player] = (shares[player] as number) + 1 / winners
    }
    boards += 1
  }

  const unknown = hands.flatMap((hand, player) =>
    hand.length === 0 ? [player] : [],
  )
  const exact =
    unknown.length === 0 && combinations(deck.length, missing) <= MAX_EXACT

  if (exact) {
    const deal = (from: number, left: number) => {
      if (left === 0) return compare()
      for (let i = from; i <= deck.length - left; i += 1) {
        const card = deck[i] as number
        add(table, 0, card)
        deal(i + 1, left - 1)
        remove(table, 0, card)
      }
    }
    deal(0, missing)
  } else {
    const drawn = missing + unknown.length * 2
    for (let sample = 0; sample < SAMPLES; sample += 1) {
      // Shuffle only as many cards as this deal needs.
      for (let i = 0; i < drawn; i += 1) {
        const j = i + Math.floor(random() * (deck.length - i))
        const card = deck[j] as number
        deck[j] = deck[i] as number
        deck[i] = card
      }
      for (let i = 0; i < missing; i += 1) add(table, 0, deck[i] as number)
      unknown.forEach((player, i) => {
        add(held, player * 4, deck[missing + i * 2] as number)
        add(held, player * 4, deck[missing + i * 2 + 1] as number)
      })
      compare()
      for (let i = 0; i < missing; i += 1) remove(table, 0, deck[i] as number)
      for (const player of unknown) held.fill(0, player * 4, player * 4 + 4)
    }
  }

  return {
    players: Array.from({ length: count }, (_, player) => ({
      win: (wins[player] as number) / boards,
      tie: (ties[player] as number) / boards,
      equity: (shares[player] as number) / boards,
    })),
    boards,
    exact,
  }
}
