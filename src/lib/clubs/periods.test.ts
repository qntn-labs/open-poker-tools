import { expect, it } from 'vitest'
import { isInPeriod, listPeriods, pickPeriod } from './periods'

const game = {
  seasonId: 'spring',
  // Already 2027 in Brussels, still 2026 in New York.
  startsAt: new Date('2027-01-01T01:00:00Z'),
  timeZone: 'America/New_York',
}

it('offers seasons, then years by local time, then everything', () => {
  const periods = listPeriods(
    [{ id: 'spring', name: 'Spring' }],
    [game, { ...game, seasonId: null, timeZone: 'Europe/Brussels' }],
  )
  expect(periods.map((period) => period.label)).toEqual([
    'Spring',
    '2027',
    '2026',
    'All time',
  ])
  const at = (key?: string) => pickPeriod(periods, key)
  expect(at().key).toBe('spring')
  expect(at('2026').key).toBe('2026')
  expect(at('gone').key).toBe('spring')
  expect(isInPeriod(game, at('2026'))).toBe(true)
  expect(isInPeriod(game, at('2027'))).toBe(false)
  expect(isInPeriod({ ...game, seasonId: null }, at('spring'))).toBe(false)
})

it('shows all time when there are no seasons', () => {
  expect(pickPeriod(listPeriods([], [game])).key).toBe('all')
})
