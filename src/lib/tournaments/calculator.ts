import { BLINDS } from './levels'
import type { Level } from './levels'

const CHIPS = [5, 25, 100, 500, 1000, 5000, 25_000, 100_000]
const LENGTHS = [5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60, 90, 120]
const BREAK = 10
/** About how long people play before they want a break. */
const BETWEEN_BREAKS = 80
/** Levels after the expected end, so a slow game never runs out of them. */
const SPARE = 4

/** The smallest chip needed to pay every blind and ante in these levels. */
function smallestChip(levels: Level[]) {
  const amounts = levels.flatMap((level) =>
    level.kind === 'blinds'
      ? [level.smallBlind, level.bigBlind, level.ante]
      : [],
  )
  if (amounts.length === 0) return null
  return CHIPS.findLast((chip) => amounts.every((n) => n % chip === 0)) ?? null
}

/** The chips that can leave the table in the break at `index`. */
function chipsToSwap(levels: Level[], index: number) {
  const previous = levels
    .slice(0, index)
    .findLastIndex((level) => level.kind === 'break')
  const before = smallestChip(levels.slice(previous + 1))
  const after = smallestChip(levels.slice(index + 1))
  if (!before || !after) return []
  return CHIPS.filter((chip) => chip >= before && chip < after)
}

/** A note for the break at `index`, or null when every chip is still needed. */
export function swapNote(levels: Level[], index: number) {
  if (levels[index]?.kind !== 'break') return null
  const chips = chipsToSwap(levels, index)
  return chips.length > 0 ? `Swap the ${chips.join(' and ')} chips` : null
}

/**
 * Blinds for the time people have. A game is usually over once all the chips
 * together are worth about 20 big blinds, so the blinds climb from a deep
 * start to that point in the hours given.
 */
export function suggestLevels(options: {
  players: number
  startingStack: number
  hours: number
}) {
  const { players, startingStack, hours } = options
  const first = Math.max(
    0,
    BLINDS.findLastIndex(([, big]) => big <= startingStack / 75),
  )
  const reach = BLINDS.findIndex(
    ([, big]) => big >= (startingStack * players) / 20,
  )
  const last = Math.max(first + 1, reach === -1 ? BLINDS.length - 1 : reach)
  const steps = last - first + 1

  const total = hours * 60
  const breaks = Math.max(0, Math.ceil(total / (BETWEEN_BREAKS + BREAK)) - 1)
  const playing = total - breaks * BREAK
  // The shortest levels that do not need more steps than there are.
  const minutes =
    LENGTHS.find((length) => Math.round(playing / length) <= steps) ?? 120
  const count = Math.max(2, Math.round(playing / minutes))

  const climb = Array.from(
    { length: count },
    (_, index) =>
      first + Math.round((index * (last - first)) / Math.max(1, count - 1)),
  )
  const ladder = [
    ...climb,
    ...Array.from({ length: SPARE }, (_, index) => last + index + 1),
  ].flatMap((index) => (BLINDS[index] ? [BLINDS[index]] : []))

  const levels = ladder.flatMap(([smallBlind, bigBlind], index): Level[] => {
    const level: Level = {
      kind: 'blinds',
      smallBlind,
      bigBlind,
      // One ante for the table, paid by the big blind, once stacks get short.
      ante: index >= Math.ceil(count / 3) ? bigBlind : 0,
      minutes,
    }
    const played = index + 1
    const isBreak = Array.from({ length: breaks }, (_, at) =>
      Math.round(((at + 1) * count) / (breaks + 1)),
    ).includes(played)
    return isBreak && played < count
      ? [level, { kind: 'break', minutes: BREAK }]
      : [level]
  })
  return {
    levels: levels.map((level, index): Level => {
      const note = swapNote(levels, index)
      return note ? { ...level, note } : level
    }),
    /** The level the game should end around. */
    lastLevel: count,
    minutes,
  }
}
