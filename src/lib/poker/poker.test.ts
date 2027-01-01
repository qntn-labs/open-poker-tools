import { describe, expect, it } from 'vitest'
import { cardCode, DECK, parseCard, parseCards } from './cards'
import { calculateEquity } from './equity'
import { evaluate, HAND_NAMES, handName } from './evaluate'

const cards = (codes: string) => {
  const parsed = parseCards(codes.replaceAll(' ', ''))
  if (!parsed) throw new Error(`Bad cards: ${codes}`)
  return parsed
}
const compare = (board: string, a: string, b: string) =>
  Math.sign(evaluate(cards(board + a)) - evaluate(cards(board + b)))

it('reads and writes every card', () => {
  for (const card of DECK) expect(parseCard(cardCode(card))).toBe(card)
  expect(parseCards('AsAs')).toBeNull()
  expect(parseCards('As1x')).toBeNull()
})

describe('comparing hands', () => {
  // The first group is what the old calculator got wrong.
  it.each([
    ['four of a kind: the kicker decides', '9s9h9d9c 2s', 'AhKh', 'QhJh', 1],
    ['a pair: the sixth card does not', 'AsAhKd 9c 8s', '3d2c', '5h4h', 0],
    ['high card: the sixth card does not', 'AsKhQd 9c 8s', '3d2c', '5h4h', 0],
    ['a full house: a third pair does not', 'AsAhAd KcKs', 'QhQd', '2h2d', 0],
    [
      'two pair: a third pair is only a kicker',
      'AsAhKd Kc Qs',
      '3d3c',
      '5h4h',
      0,
    ],
    ['a flush: the fifth card decides', 'As Ks Qs 2s 3d', '9s4h', '8s4d', 1],
    ['a flush on the board splits', 'As Ks Qs Js 9s', '2h3h', '8s4d', 0],
    ['a six high straight beats a wheel', '2s3h4d5c Kd', '6hKs', 'AhKh', 1],
    ['the higher of two full houses', 'QsQh 7d7c 2s', 'Qd3c', '7h3d', 1],
    ['two sets of trips make a full house', 'QsQhQd 7d7c', '7hAd', 'AhKh', 0],
    ['a flush beats a straight', '9s8s7s 2d 6h', 'AsKs', 'Th5c', 1],
    ['a straight flush beats four of a kind', '9s8s7s 9d9h', '6s5s', '9cAd', 1],
  ])('%s', (_, board, a, b, winner) => {
    expect(compare(board, a, b)).toBe(winner)
    expect(compare(board, b, a)).toBe(winner === 0 ? 0 : -winner)
  })
})

it('counts every five card hand as the known totals', () => {
  const totals = new Map<string, number>()
  for (let a = 0; a < 48; a += 1)
    for (let b = a + 1; b < 49; b += 1)
      for (let c = b + 1; c < 50; c += 1)
        for (let d = c + 1; d < 51; d += 1)
          for (let e = d + 1; e < 52; e += 1) {
            const name = handName(evaluate([a, b, c, d, e]))
            totals.set(name, (totals.get(name) ?? 0) + 1)
          }
  expect(HAND_NAMES.map((name) => totals.get(name))).toEqual([
    1_302_540, 1_098_240, 123_552, 54_912, 10_200, 5108, 3744, 624, 40,
  ])
})

describe('equity', () => {
  const equity = (hands: string[], board = '') =>
    calculateEquity({
      hands: hands.map(cards),
      board: cards(board),
    })

  // Checked against a separate, deliberately naive evaluator.
  it.each([
    ['AsAh', 'KsKh', 0.8264],
    ['AsKs', 'QhQd', 0.4605],
    ['AhKh', '7c2d', 0.693],
  ])('%s against %s', (a, b, expected) => {
    const result = equity([a, b])
    expect(result).toMatchObject({ exact: true, boards: 1_712_304 })
    expect(result.players[0]?.equity).toBeCloseTo(expected, 2)
  })

  it('is certain on the river and splits ties', () => {
    expect(equity(['AsKs', 'AdKd'], '2h3h7c8cJd').players).toEqual([
      { win: 0, tie: 1, equity: 0.5 },
      { win: 0, tie: 1, equity: 0.5 },
    ])
  })

  it('compares every turn and river for three players', () => {
    const result = equity(['AsAh', 'KsKh', '7c8c'], '6c9cKd')
    expect(result).toMatchObject({ exact: true, boards: 903 })
    const total = result.players.reduce((sum, p) => sum + p.equity, 0)
    expect(total).toBeCloseTo(1, 10)
  })

  it('samples when a hand is unknown', () => {
    const result = equity(['AsAh', ''])
    expect(result.exact).toBe(false)
    expect(result.players[0]?.equity).toBeCloseTo(0.852, 1)
  })

  it('refuses a card used twice', () => {
    expect(() => equity(['AsAh', 'AsKh'])).toThrow('valid deal')
  })
})
