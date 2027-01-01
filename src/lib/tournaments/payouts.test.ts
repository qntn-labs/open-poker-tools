import { describe, expect, it } from 'vitest'
import {
  calculatePayouts,
  defaultPayoutShares,
  FULL_SHARE,
  splitPrizes,
} from './payouts'

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

describe('payouts', () => {
  it('pays three places in a nine player game', () => {
    expect(calculatePayouts(18_000, defaultPayoutShares(9))).toEqual([
      9500, 5000, 3500,
    ])
  })

  it('shares and prizes add up and never rise, for every field size', () => {
    for (let entries = 1; entries <= 300; entries += 1) {
      const shares = defaultPayoutShares(entries)
      expect(sum(shares)).toBe(FULL_SHARE)
      const pool = entries * 2350
      const prizes = calculatePayouts(pool, shares)
      expect(sum(prizes)).toBe(pool)
      expect(prizes).toEqual(prizes.toSorted((a, b) => b - a))
      expect(prizes.at(-1)).toBeGreaterThan(0)
    }
  })

  it('shares out the places that nobody can take', () => {
    expect(calculatePayouts(4000, [5000, 3000, 2000], 2)).toEqual([2500, 1500])
  })

  it('gives every paid place something, however small the buy-in', () => {
    const prizes = calculatePayouts(10_000, defaultPayoutShares(100))
    expect(prizes).toHaveLength(15)
    expect(Math.min(...prizes)).toBeGreaterThan(0)
    expect(sum(prizes)).toBe(10_000)
  })

  it('pays nothing for a free game', () => {
    expect(calculatePayouts(0, defaultPayoutShares(9))).toEqual([])
  })
})

describe('a deal', () => {
  it('guarantees the lowest prize and splits the rest by chips', () => {
    // 20 each, and 40 left for 50%, 30% and 20% of the chips.
    expect(splitPrizes([5000, 3000, 2000], [20_000, 50_000, 30_000])).toEqual([
      2800, 4000, 3200,
    ])
  })

  it('splits evenly between equal stacks, to the coin', () => {
    expect(splitPrizes([5000, 3000, 2000], [1, 1, 1])).toEqual([
      3400, 3300, 3300,
    ])
    expect(splitPrizes([6550, 3500], [1, 1, 1])).toEqual([3350, 3350, 3350])
  })

  it('never gives the chip leader more than first prize', () => {
    expect(splitPrizes([5000, 3000, 2000], [98, 1, 1])).toEqual([
      5000, 2500, 2500,
    ])
  })

  it('shares the prizes when there are more players than paid places', () => {
    expect(splitPrizes([10_000], [3, 1])).toEqual([7500, 2500])
  })

  it('pays out every cent, and more for more chips', () => {
    for (let players = 2; players <= 9; players += 1) {
      for (let pool = 1; pool < 60_000; pool += 997) {
        const prizes = calculatePayouts(pool, defaultPayoutShares(30), players)
        const stacks = Array.from(
          { length: players },
          (_, i) => 1 + ((i * 7919 + pool) % 25_000),
        )
        const split = splitPrizes(prizes, stacks)
        expect(sum(split)).toBe(pool)
        expect(Math.max(...split)).toBeLessThanOrEqual(prizes[0] ?? 0)
        if (prizes.length === players)
          expect(Math.min(...split)).toBeGreaterThanOrEqual(prizes.at(-1) ?? 0)
        const byStack = split.toSorted(
          (a, b) =>
            (stacks[split.indexOf(b)] ?? 0) - (stacks[split.indexOf(a)] ?? 0),
        )
        expect(byStack).toEqual(split.toSorted((a, b) => b - a))
      }
    }
  })
})
