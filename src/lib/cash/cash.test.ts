import { describe, expect, it } from 'vitest'
import { addUp, settle, standing } from './cash'
import type { Move } from './cash'

const buyIn = (cents: number): Move => ({ kind: 'buyIn', cents })
const cashOut = (cents: number): Move => ({ kind: 'cashOut', cents })

it('follows someone who leaves and comes back', () => {
  expect(standing([]).state).toBe('waiting')
  const moves = [buyIn(5000), buyIn(2000), cashOut(9000)]
  expect(standing(moves)).toEqual({
    inCents: 7000,
    outCents: 9000,
    netCents: 2000,
    state: 'left',
  })
  expect(standing([...moves, buyIn(1000)])).toMatchObject({
    netCents: 1000,
    state: 'playing',
  })
  // Going broke is a cash-out of nothing.
  expect(standing([buyIn(5000), cashOut(0)]).state).toBe('left')
})

it('knows how much should still be on the table', () => {
  expect(
    addUp([standing([buyIn(5000)]), standing([buyIn(5000), cashOut(8000)])]),
  ).toEqual({ inCents: 10_000, outCents: 8000, tableCents: 2000, playing: 1 })
})

describe('who pays whom', () => {
  const net = (amounts: Record<string, number>) =>
    Object.entries(amounts).map(([id, netCents]) => ({ id, netCents }))

  it('settles matching amounts between two people', () => {
    expect(settle(net({ a: -3000, b: 5000, c: -5000, d: 3000, e: 0 }))).toEqual(
      [
        { from: 'a', to: 'd', cents: 3000 },
        { from: 'c', to: 'b', cents: 5000 },
      ],
    )
  })

  it('gives everyone exactly what they are owed, with few payments', () => {
    const people = net({ a: -7005, b: 2500, c: 6100, d: -3000, e: 1405 })
    const transfers = settle(people)
    expect(transfers.length).toBeLessThan(people.length)
    for (const { id, netCents } of people) {
      const sum = (key: 'from' | 'to') =>
        transfers.reduce(
          (total, one) => total + (one[key] === id ? one.cents : 0),
          0,
        )
      expect(sum('to') - sum('from')).toBe(netCents)
    }
    expect(transfers.every((one) => one.cents > 0)).toBe(true)
  })
})
