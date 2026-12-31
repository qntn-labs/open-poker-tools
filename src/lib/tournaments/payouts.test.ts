import { describe, expect, it } from 'vitest'
import { calculatePayouts, defaultPayoutShares, FULL_SHARE } from './payouts'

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

  it('pays nothing for a free game', () => {
    expect(calculatePayouts(0, defaultPayoutShares(9))).toEqual([])
  })
})
