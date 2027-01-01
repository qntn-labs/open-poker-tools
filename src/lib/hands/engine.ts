import { RANKS } from '#/lib/poker/cards'
import type { Card } from '#/lib/poker/cards'
import { evaluate } from '#/lib/poker/evaluate'
import { formatChips } from '#/lib/format'

/**
 * A no-limit hold'em hand as it was played. Everything else, such as whose
 * turn it is, the pot and who won, is worked out from this by `replay`.
 */
export type Hand = {
  smallBlind: number
  bigBlind: number
  /** Paid by the big blind for the whole table. */
  ante: number
  /** From the small blind round to the button. Heads-up, the button is first. */
  players: HandPlayer[]
  hero: number
  actions: HandAction[]
  /** Up to five cards, in the order they came. */
  board: Card[]
}
type HandPlayer = {
  name: string
  stack: number
  /** Two cards, or null while nobody but the player knows them. */
  cards: Card[] | null
  /** Threw the cards away at showdown, so cannot win. */
  mucked: boolean
}
export type HandAction =
  | { type: 'fold' }
  /** Checks when there is nothing to call. */
  | { type: 'call' }
  /** Bets or raises to this total for the street. */
  | { type: 'raise'; to: number }

export const STREETS = ['Preflop', 'Flop', 'Turn', 'River'] as const
const BOARD_CARDS = [0, 3, 4, 5]

/** The table at one moment. Lists are by player. */
export type Table = {
  street: number
  stacks: number[]
  /** Chips put in on this street. */
  bets: number[]
  /** Chips put in during the whole hand. */
  committed: number[]
  folded: boolean[]
  dead: number
  pot: number
  board: Card[]
}
export type Step = { player: number | null; text: string; table: Table }
export type Pot = { amount: number; players: number[] }
export type Turn = {
  type: 'act'
  player: number
  toCall: number
  /** Null when this player may only call or fold. */
  raise: { min: number; max: number } | null
}
export type Next =
  | Turn
  | { type: 'board'; cards: number }
  | { type: 'showdown'; players: number[] }
  | { type: 'done'; won: number[] }

class HandError extends Error {}

const POSITIONS: Record<number, string[]> = {
  2: ['BTN', 'BB'],
  3: ['SB', 'BB', 'BTN'],
  4: ['SB', 'BB', 'CO', 'BTN'],
  5: ['SB', 'BB', 'UTG', 'CO', 'BTN'],
  6: ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'],
  7: ['SB', 'BB', 'UTG', 'LJ', 'HJ', 'CO', 'BTN'],
  8: ['SB', 'BB', 'UTG', 'UTG+1', 'LJ', 'HJ', 'CO', 'BTN'],
  9: ['SB', 'BB', 'UTG', 'UTG+1', 'UTG+2', 'LJ', 'HJ', 'CO', 'BTN'],
}
export const positions = (players: number) => POSITIONS[players] ?? []

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0)

/** Splits the chips into a main pot and side pots, for players still in. */
export function splitPots({
  committed,
  folded,
  dead,
}: Pick<Table, 'committed' | 'folded' | 'dead'>): Pot[] {
  const live = committed.flatMap((_, player) => (folded[player] ? [] : player))
  const levels = [...new Set(live.map((player) => committed[player] ?? 0))]
    .filter((level) => level > 0)
    .toSorted((a, b) => a - b)
  const pots: Pot[] = []
  let below = 0
  for (const [index, level] of levels.entries()) {
    // A folded player may have put in more than anyone who stayed.
    const cap = index === levels.length - 1 ? Infinity : level
    const amount = sum(
      committed.map((chips) => Math.min(chips, cap) - Math.min(chips, below)),
    )
    pots.push({
      amount: amount + (index === 0 ? dead : 0),
      players: live.filter((player) => (committed[player] ?? 0) >= level),
    })
    below = level
  }
  return pots
}

/** What each player gets back, or null while a pot cannot be decided. */
function payOut(hand: Hand, table: Table): number[] | null {
  const won = hand.players.map(() => 0)
  for (const pot of splitPots(table)) {
    const contenders = pot.players.filter(
      (player) => !hand.players[player]?.mucked,
    )
    let winners = contenders
    if (pot.players.length === 1) winners = pot.players
    else if (contenders.length > 1) {
      const scores = contenders.map((player) => {
        const cards = hand.players[player]?.cards
        return cards ? evaluate([...cards, ...table.board]) : null
      })
      if (scores.includes(null)) return null
      const best = Math.max(...scores.map((score) => score ?? 0))
      winners = contenders.filter((_, index) => scores[index] === best)
    }
    if (winners.length === 0) return null
    // Odd chips go one by one to the players closest to the left of the button.
    const share = Math.floor(pot.amount / winners.length)
    const odd = pot.amount - share * winners.length
    for (const [index, player] of winners.entries())
      won[player] = (won[player] ?? 0) + share + (index < odd ? 1 : 0)
  }
  return won
}

/**
 * Plays a hand from the start. Returns every step, and what comes next.
 * Throws a `HandError` when an action was not allowed.
 */
export function replay(hand: Hand): { steps: Step[]; next: Next } {
  const count = hand.players.length
  const stacks = hand.players.map((player) => player.stack)
  const committed = hand.players.map(() => 0)
  let bets = hand.players.map(() => 0)
  const folded = hand.players.map(() => false)
  let dead = 0
  let street = 0
  const steps: Step[] = []

  const table = (): Table => ({
    street,
    stacks: [...stacks],
    bets: [...bets],
    committed: [...committed],
    folded: [...folded],
    dead,
    pot: sum(committed) + dead,
    board: hand.board.slice(0, BOARD_CARDS[street]),
  })
  const log = (player: number | null, text: string) =>
    steps.push({ player, text, table: table() })
  const pay = (player: number, chips: number) => {
    const paid = Math.min(chips, stacks[player] ?? 0)
    stacks[player] = (stacks[player] ?? 0) - paid
    committed[player] = (committed[player] ?? 0) + paid
    bets[player] = (bets[player] ?? 0) + paid
  }

  pay(0, hand.smallBlind)
  pay(1, hand.bigBlind)
  // The ante is dead money: it buys no share of a side pot.
  dead = Math.min(hand.ante, stacks[1] ?? 0)
  stacks[1] = (stacks[1] ?? 0) - dead
  log(null, 'Blinds are in')

  let nextAction = 0
  for (;;) {
    const live = () =>
      hand.players.flatMap((_, player) => (folded[player] ? [] : player))
    const canAct = (player: number) =>
      !folded[player] && (stacks[player] ?? 0) > 0

    // Betting starts left of the button, and preflop left of the big blind.
    const first = street === 0 ? 2 % count : count === 2 ? 1 : 0
    const order = hand.players.map((_, index) => (first + index) % count)
    let currentBet = street === 0 ? hand.bigBlind : 0
    let minRaise = hand.bigBlind
    /** Since the last full raise. Someone who acted may not raise again. */
    let acted = hand.players.map(() => false)
    let from = 0

    const facing = (player: number) => currentBet - (bets[player] ?? 0)
    const mustAct = (player: number) => {
      if (!canAct(player)) return false
      const bet = bets[player] ?? 0
      if (facing(player) > 0)
        return live().some(
          (other) =>
            other !== player && (canAct(other) || (bets[other] ?? 0) > bet),
        )
      // Nobody left to bet against: the rest of the board just runs out.
      const others = live().filter((other) => other !== player && canAct(other))
      return !acted[player] && others.length > 0
    }

    while (live().length > 1) {
      const turn = order
        .map((_, index) => (from + index) % count)
        .find((index) => mustAct(order[index] ?? 0))
      if (turn === undefined) break
      const player = order[turn] ?? 0
      const bet = bets[player] ?? 0
      const stack = stacks[player] ?? 0
      const max = bet + stack
      const opponents = live().some(
        (other) => other !== player && canAct(other),
      )
      const raise =
        max > currentBet && !acted[player] && opponents
          ? { min: Math.min(currentBet + minRaise, max), max }
          : null
      const toCall = Math.min(facing(player), stack)

      const action = hand.actions[nextAction]
      if (!action)
        return { steps, next: { type: 'act', player, toCall, raise } }
      nextAction += 1

      if (action.type === 'fold') {
        folded[player] = true
        log(player, 'folds')
      } else if (action.type === 'call') {
        pay(player, toCall)
        log(
          player,
          toCall === 0
            ? 'checks'
            : `calls ${formatChips(toCall)}${stacks[player] === 0 ? ' and is all-in' : ''}`,
        )
      } else {
        if (!raise || action.to < raise.min || action.to > raise.max)
          throw new HandError('That raise is not allowed')
        const opening = currentBet === 0
        const size = action.to - currentBet
        if (size >= minRaise) {
          minRaise = size
          acted = hand.players.map(() => false)
        }
        currentBet = action.to
        pay(player, action.to - bet)
        log(
          player,
          `${opening ? 'bets' : 'raises to'} ${formatChips(action.to)}${stacks[player] === 0 ? ' and is all-in' : ''}`,
        )
      }
      acted[player] = true
      from = (turn + 1) % count
    }

    if (live().length === 1) {
      if (
        hand.actions.length > nextAction ||
        hand.board.length > table().board.length
      )
        throw new HandError('The hand was already over')
      return finish(null)
    }
    if (street === 3) {
      if (hand.actions.length > nextAction)
        throw new HandError('The hand was already over')
      return finish(live())
    }
    const needed = BOARD_CARDS[street + 1] ?? 5
    if (hand.board.length < needed) {
      if (hand.actions.length > nextAction)
        throw new HandError('The next cards are missing')
      const shown = BOARD_CARDS[street] ?? 0
      return { steps, next: { type: 'board', cards: needed - shown } }
    }
    street += 1
    bets = hand.players.map(() => 0)
    log(null, STREETS[street] ?? '')
  }

  function finish(showdown: number[] | null): { steps: Step[]; next: Next } {
    const end = table()
    const won = payOut(hand, end)
    if (!won) {
      return { steps, next: { type: 'showdown', players: showdown ?? [] } }
    }
    return { steps, next: { type: 'done', won } }
  }
}

/** Takes back what was shown at the end, or else the last action or cards. */
export function undo(hand: Hand): Hand {
  const shown = hand.players.some(
    (player, index) => player.mucked || (index !== hand.hero && player.cards),
  )
  if (shown) {
    const players = hand.players.map((player, index) => ({
      ...player,
      cards: index === hand.hero ? player.cards : null,
      mucked: false,
    }))
    return { ...hand, players }
  }
  const { steps } = replay(hand)
  const last = steps.at(-1)
  if (!last || steps.length === 1) return hand
  return last.player === null
    ? {
        ...hand,
        board: hand.board.slice(0, BOARD_CARDS[last.table.street - 1]),
      }
    : { ...hand, actions: hand.actions.slice(0, -1) }
}

/** What the player who recorded the hand won or lost in it. */
export function heroResult(hand: Hand): number | null {
  const { steps, next } = replay(hand)
  const left = steps.at(-1)?.table.stacks[hand.hero]
  const start = hand.players[hand.hero]?.stack
  if (next.type !== 'done' || left === undefined || start === undefined)
    return null
  return left + (next.won[hand.hero] ?? 0) - start
}

/** A player's name, or their position when it was not filled in. */
export function playerName(hand: Hand, player: number) {
  return (
    hand.players[player]?.name ||
    (positions(hand.players.length)[player] ?? 'Player')
  )
}

/** Such as "AKs from the CO". */
export function defaultTitle(hand: Hand) {
  const position = positions(hand.players.length)[hand.hero] ?? ''
  const cards = hand.players[hand.hero]?.cards
  const [high, low] = (cards ?? []).toSorted((a, b) => (b % 13) - (a % 13))
  if (high === undefined || low === undefined)
    return `Hand from the ${position}`
  const ranks = `${RANKS[high % 13]}${RANKS[low % 13]}`
  const suited = Math.floor(high / 13) === Math.floor(low / 13) ? 's' : 'o'
  return `${ranks}${high % 13 === low % 13 ? '' : suited} from the ${position}`
}
