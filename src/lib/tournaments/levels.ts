import { z } from 'zod'

const minutes = z.number().int().min(1).max(240)
const chips = z.number().int().min(0).max(100_000_000)

/** Shown on the clock while the level runs, such as "Swap the 25 chips". */
const note = z.string().trim().max(60, 'Keep the note short').optional()

const levelSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('blinds'),
      smallBlind: chips.min(1, 'Enter a small blind'),
      bigBlind: chips.min(1, 'Enter a big blind'),
      ante: chips,
      minutes,
      note,
    })
    .refine((level) => level.bigBlind >= level.smallBlind, {
      message: 'The big blind cannot be lower than the small blind',
      path: ['bigBlind'],
    }),
  z.object({ kind: z.literal('break'), minutes, note }),
])

export const levelsSchema = z
  .array(levelSchema)
  .min(1, 'Add at least one level')
  .max(100)
  .refine((levels) => levels[0]?.kind !== 'break', {
    message: 'The first level cannot be a break',
  })

export type Level = z.infer<typeof levelSchema>

/** The number players see: breaks do not count, and keep the level before. */
export function levelNumber(levels: Level[], index: number) {
  return levels.slice(0, index + 1).filter((level) => level.kind === 'blinds')
    .length
}

/** How long it takes when every level is played. */
export function longestHours(levels: Level[]) {
  const total = levels.reduce((sum, level) => sum + level.minutes, 0)
  return `up to ${Math.round(total / 6) / 10} hours`
}

/**
 * The same blinds for the same time, whatever the note says. The database
 * returns the fields in another order, so not by their JSON.
 */
export function isSameLevel(a: Level | undefined, b: Level | undefined) {
  if (a?.minutes !== b?.minutes) return false
  if (a?.kind !== 'blinds' || b?.kind !== 'blinds') return a?.kind === b?.kind
  return (
    a.smallBlind === b.smallBlind &&
    a.bigBlind === b.bigBlind &&
    a.ante === b.ante
  )
}

/**
 * Where the level being played ends up when the list is edited during a game.
 * Adding or removing another level must not change the blinds on the table.
 */
export function moveLevel(before: Level[], after: Level[], index: number) {
  const nearest = after
    .flatMap((level, at) => (isSameLevel(level, before[index]) ? at : []))
    .toSorted((a, b) => Math.abs(a - index) - Math.abs(b - index))[0]
  // Not found when it was itself edited or removed.
  return nearest ?? Math.min(index, after.length - 1)
}

export const BLINDS: Array<[number, number]> = [
  [5, 10],
  [10, 20],
  [15, 30],
  [25, 50],
  [50, 100],
  [75, 150],
  [100, 200],
  [150, 300],
  [200, 400],
  [300, 600],
  [400, 800],
  [500, 1000],
  [700, 1400],
  [1000, 2000],
  [1500, 3000],
  [2000, 4000],
  [3000, 6000],
  [4000, 8000],
  [6000, 12_000],
  [8000, 16_000],
  [10_000, 20_000],
  [15_000, 30_000],
  [20_000, 40_000],
  [30_000, 60_000],
  [40_000, 80_000],
  [60_000, 120_000],
  [80_000, 160_000],
  [100_000, 200_000],
  [150_000, 300_000],
  [200_000, 400_000],
  [300_000, 600_000],
  [400_000, 800_000],
  [500_000, 1_000_000],
]

function buildLevels(options: {
  from: number
  count: number
  minutes: number
  breakEvery: number
  anteFrom: number
}): Level[] {
  return BLINDS.slice(options.from, options.from + options.count).flatMap(
    ([smallBlind, bigBlind], index): Level[] => {
      const level: Level = {
        kind: 'blinds',
        smallBlind,
        bigBlind,
        // One ante for the table, paid by the big blind.
        ante: index >= options.anteFrom ? bigBlind : 0,
        minutes: options.minutes,
      }
      const breakAfter =
        (index + 1) % options.breakEvery === 0 && index + 1 < options.count
      return breakAfter ? [level, { kind: 'break', minutes: 10 }] : [level]
    },
  )
}

export type Preset = {
  id: string
  name: string
  startingStack: number
  lateRegLevels: number
  levels: Level[]
}

export const PRESETS: [Preset, ...Preset[]] = [
  {
    id: 'standard',
    name: 'Standard',
    startingStack: 10_000,
    lateRegLevels: 4,
    levels: buildLevels({
      from: 3,
      count: 15,
      minutes: 20,
      breakEvery: 4,
      anteFrom: 5,
    }),
  },
  {
    id: 'turbo',
    name: 'Turbo',
    startingStack: 10_000,
    lateRegLevels: 4,
    levels: buildLevels({
      from: 3,
      count: 16,
      minutes: 10,
      breakEvery: 6,
      anteFrom: 6,
    }),
  },
  {
    id: 'deep',
    name: 'Deep stack',
    startingStack: 30_000,
    lateRegLevels: 6,
    levels: buildLevels({
      from: 3,
      count: 18,
      minutes: 30,
      breakEvery: 4,
      anteFrom: 5,
    }),
  },
]
