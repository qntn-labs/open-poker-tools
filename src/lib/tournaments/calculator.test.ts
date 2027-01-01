import { describe, expect, it } from 'vitest'
import { suggestLevels, swapNote } from './calculator'
import { levelsSchema, levelNumber } from './levels'
import type { Level } from './levels'

const blinds = (smallBlind: number): Level => ({
  kind: 'blinds',
  smallBlind,
  bigBlind: smallBlind * 2,
  ante: 0,
  minutes: 20,
})

describe('suggestLevels', () => {
  it.each([
    [2, 1000, 1],
    [6, 5000, 2],
    [10, 10_000, 4],
    [27, 20_000, 5],
    [200, 50_000, 10],
    [500, 1_000_000, 12],
  ])(
    '%i players with %i chips take about %i hours',
    (players, startingStack, hours) => {
      const { levels, lastLevel } = suggestLevels({
        players,
        startingStack,
        hours,
      })
      expect(levelsSchema.safeParse(levels).success).toBe(true)

      const played = levels.filter(
        (level, index) =>
          levelNumber(levels, index) < lastLevel ||
          (level.kind === 'blinds' && levelNumber(levels, index) === lastLevel),
      )
      const total = played.reduce((sum, level) => sum + level.minutes, 0)
      expect(Math.abs(total - hours * 60)).toBeLessThanOrEqual(
        hours * 60 * 0.15,
      )

      const bigs = levels.flatMap((l) =>
        l.kind === 'blinds' ? l.bigBlind : [],
      )
      expect(bigs).toEqual([...new Set(bigs)].toSorted((a, b) => a - b))
    },
  )

  it('ends when all the chips are worth about 20 big blinds', () => {
    const { levels, lastLevel } = suggestLevels({
      players: 10,
      startingStack: 10_000,
      hours: 4,
    })
    const played = levels.filter((level) => level.kind === 'blinds')
    expect(played[0]).toMatchObject({ bigBlind: 100, ante: 0 })
    expect(played[lastLevel - 1]).toMatchObject({ bigBlind: 6000, ante: 6000 })
    expect(played.length).toBeGreaterThan(lastLevel)
  })
})

describe('swapNote', () => {
  const pause: Level = { kind: 'break', minutes: 10 }
  it.each([
    [[blinds(25), pause, blinds(100)], 1, 'Swap the 25 chips'],
    [[blinds(25), pause, blinds(500)], 1, 'Swap the 25 and 100 chips'],
    // 75 still needs the small chips.
    [[blinds(25), pause, blinds(75), blinds(100)], 1, null],
    // They went in the first break.
    [
      [blinds(25), pause, blinds(100), pause, blinds(200), blinds(300)],
      3,
      null,
    ],
    [[blinds(25), blinds(100)], 0, null],
    [[blinds(25), pause], 1, null],
  ])('case %#', (levels, index, note) => {
    expect(swapNote(levels, index)).toBe(note)
  })
})
