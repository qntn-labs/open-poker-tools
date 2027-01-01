import { describe, expect, it } from 'vitest'
import { parseCards } from '#/lib/poker/cards'
import { defaultTitle, heroResult, replay, splitPots, undo } from './engine'
import type { Hand, HandAction } from './engine'

const cards = (codes: string) => parseCards(codes) ?? []
const fold: HandAction = { type: 'fold' }
const call: HandAction = { type: 'call' }
const raise = (to: number): HandAction => ({ type: 'raise', to })

/** Blinds 50/100. A hole of '' is unknown, and '-' was mucked. */
function deal(
  stacks: number[],
  actions: HandAction[],
  board = '',
  holes: string[] = [],
  ante = 0,
): Hand {
  return {
    smallBlind: 50,
    bigBlind: 100,
    ante,
    hero: 0,
    players: stacks.map((stack, index) => {
      const hole = holes[index] ?? ''
      return {
        name: `P${index}`,
        stack,
        cards: hole.length === 4 ? cards(hole) : null,
        mucked: hole === '-',
      }
    }),
    actions,
    board: cards(board),
  }
}
const next = (hand: Hand) => replay(hand).next

describe('whose turn it is', () => {
  it('starts left of the big blind, and gives the big blind an option', () => {
    expect(next(deal([1000, 1000, 1000], []))).toEqual({
      type: 'act',
      player: 2,
      toCall: 100,
      raise: { min: 200, max: 1000 },
    })
    expect(next(deal([1000, 1000, 1000], [call, call]))).toMatchObject({
      player: 1,
      toCall: 0,
    })
    expect(next(deal([1000, 1000, 1000], [call, call, call]))).toEqual({
      type: 'board',
      cards: 3,
    })
  })

  it('has the button act first before the flop heads-up, and last after it', () => {
    expect(next(deal([1000, 1000], []))).toMatchObject({
      player: 0,
      toCall: 50,
    })
    expect(next(deal([1000, 1000], [call, call], '2c3c4c'))).toMatchObject({
      player: 1,
    })
  })

  it('needs a raise as big as the last one', () => {
    const hand = deal([5000, 5000, 5000], [raise(300)])
    expect(next(hand)).toMatchObject({ player: 0, raise: { min: 500 } })
    expect(() =>
      replay({ ...hand, actions: [raise(300), raise(450)] }),
    ).toThrow('not allowed')
  })

  it('does not reopen the betting after a short all-in', () => {
    // P2 raises to 300, P0 is all-in for 400: P2 may only call or fold.
    const hand = deal([400, 5000, 5000], [raise(300), raise(400), call])
    expect(next(hand)).toEqual({
      type: 'act',
      player: 2,
      toCall: 100,
      raise: null,
    })
  })

  it('stops the betting when everyone else is all-in', () => {
    const hand = deal([500, 5000], [raise(500), call])
    expect(next(hand)).toEqual({ type: 'board', cards: 3 })
    expect(next({ ...hand, board: cards('2c3c4c') })).toEqual({
      type: 'board',
      cards: 1,
    })
  })
})

describe('who wins', () => {
  it('gives the pot to the last player, with the uncalled bet', () => {
    const { next: end } = replay(
      deal([1000, 1000, 1000], [raise(300), fold, fold]),
    )
    expect(end).toEqual({ type: 'done', won: [0, 0, 450] })
  })

  it('makes a side pot the short stack cannot win', () => {
    // P0 is all-in for 500 with the best hand. P1 beats P2 for the rest.
    const hand = deal(
      [500, 2000, 2000],
      [raise(500), call, raise(2000), call],
      '2c7d9hJsKd',
      ['KsKh', 'JcJd', '9c9d'],
    )
    expect(next(hand)).toEqual({ type: 'done', won: [1500, 3000, 0] })
  })

  it('returns what nobody could call', () => {
    const hand = deal([500, 2000], [raise(500), call], '2c7d9hJsKd', [
      'KsKh',
      'AcQd',
    ])
    expect(next(hand)).toEqual({ type: 'done', won: [1000, 0] })
  })

  it('splits a tie, with the odd chips to the first players', () => {
    const checked = deal(
      [500, 500, 500],
      Array.from({ length: 12 }, () => call),
      'AcKcQcJcTc',
      ['2d3d', '2h3h', '2s3s'],
    )
    expect(next(checked)).toEqual({ type: 'done', won: [100, 100, 100] })
    expect(next({ ...checked, ante: 100 })).toEqual({
      type: 'done',
      won: [134, 133, 133],
    })
  })

  it('does not ask for more from a player who already covers everyone', () => {
    // The big blind only had 30 left, less than the small blind.
    expect(next(deal([1000, 30], []))).toEqual({ type: 'board', cards: 3 })
  })

  it('asks for the cards, unless all others threw theirs away', () => {
    const actions = Array.from({ length: 8 }, () => call)
    const board = '2c7d9hJsKd'
    expect(next(deal([500, 500], actions, board, ['KsKh']))).toEqual({
      type: 'showdown',
      players: [0, 1],
    })
    expect(next(deal([500, 500], actions, board, ['KsKh', '-']))).toEqual({
      type: 'done',
      won: [200, 0],
    })
  })
})

it('puts the chips of folded players in the right pots', () => {
  expect(
    splitPots({
      committed: [100, 300, 500, 500],
      folded: [false, true, false, false],
      dead: 50,
    }),
  ).toEqual([
    { amount: 450, players: [0, 2, 3] },
    { amount: 1000, players: [2, 3] },
  ])
})

it('never loses a chip', () => {
  const hand = deal(
    [700, 2300, 1500, 900],
    [call, raise(900), call, raise(2200), call],
    '2c7d9hJsKd',
    ['KsKh', 'JcJd', '9c9d', 'AcAd'],
    100,
  )
  const { steps, next: end } = replay(hand)
  if (end.type !== 'done') throw new Error('The hand is over')
  const left = steps.at(-1)?.table.stacks ?? []
  const total = [...left, ...end.won].reduce((a, b) => a + b, 0)
  expect(total).toBe(700 + 2300 + 1500 + 900)
})

it('takes back actions and cards one step at a time', () => {
  let hand = deal([500, 500], [call, call, call], '2c7d9h')
  hand = undo(hand)
  expect(hand.actions).toHaveLength(2)
  expect(hand.board).toHaveLength(3)
  hand = undo(hand)
  expect(hand.board).toHaveLength(0)
  expect(undo(undo(undo(hand))).actions).toHaveLength(0)
})

it('takes back the cards shown at the end before the last action', () => {
  const actions = Array.from({ length: 8 }, () => call)
  const hand = deal([500, 500], actions, '2c7d9hJsKd', ['KsKh', 'AcAd'])
  const back = undo(hand)
  expect(back.actions).toHaveLength(8)
  expect(back.players.map((player) => player.cards?.length)).toEqual([
    2,
    undefined,
  ])
  expect(undo(back).actions).toHaveLength(7)
})

it('sums up a hand for the player who recorded it', () => {
  const hand = deal([1000, 1000, 1000], [raise(300), fold, fold], '', ['KsAs'])
  expect(heroResult(hand)).toBe(-50)
  expect(heroResult({ ...hand, hero: 2 })).toBe(150)
  expect(heroResult({ ...hand, actions: [] })).toBeNull()
  expect(defaultTitle(hand)).toBe('AKs from the SB')
  expect(defaultTitle({ ...hand, hero: 2 })).toBe('Hand from the BTN')
})
