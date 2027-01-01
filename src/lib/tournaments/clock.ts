import { levelNumber } from './levels'
import type { Level } from './levels'

/**
 * What the database stores. The time shown is worked out from it, so every
 * screen agrees and nothing has to run while the clock ticks.
 */
export type ClockState = {
  /** The level the clock was on when it last started, stopped or moved. */
  level: number
  /** Time already played in that level at that moment. */
  elapsedMs: number
  /** When it last started, or null while it is stopped. */
  runningSince: Date | null
}

export type ClockReading = {
  level: number
  elapsedMs: number
  remainingMs: number
  running: boolean
}

function durationMs(level: Level | undefined) {
  return (level?.minutes ?? 0) * 60_000
}

export function readClock(
  levels: Level[],
  state: ClockState,
  now: Date,
): ClockReading {
  const running = state.runningSince !== null
  let level = Math.min(Math.max(state.level, 0), levels.length - 1)
  let elapsedMs =
    state.elapsedMs +
    (state.runningSince
      ? Math.max(0, now.getTime() - state.runningSince.getTime())
      : 0)

  while (level < levels.length - 1 && elapsedMs >= durationMs(levels[level])) {
    elapsedMs -= durationMs(levels[level])
    level += 1
  }

  // The last level has no end: it stays at zero until the game does.
  const total = durationMs(levels[level])
  elapsedMs = Math.min(elapsedMs, total)
  return { level, elapsedMs, remainingMs: total - elapsedMs, running }
}

export type ClockAction =
  | { type: 'start'; playedNow?: boolean }
  | { type: 'pause' }
  | { type: 'goTo'; level: number }
  | { type: 'addTime'; ms: number }

export function applyClockAction(
  levels: Level[],
  state: ClockState,
  action: ClockAction,
  now: Date,
): ClockState {
  const reading = readClock(levels, state, now)
  const current: ClockState = {
    level: reading.level,
    elapsedMs: reading.elapsedMs,
    runningSince: reading.running ? now : null,
  }

  switch (action.type) {
    case 'start':
      return { ...current, runningSince: now }
    case 'pause':
      return { ...current, runningSince: null }
    case 'goTo':
      return {
        ...current,
        level: Math.min(Math.max(action.level, 0), levels.length - 1),
        elapsedMs: 0,
      }
    case 'addTime':
      // Time can be added past the level's length, so this may go below zero.
      return {
        ...current,
        elapsedMs: Math.min(
          current.elapsedMs - action.ms,
          durationMs(levels[current.level]),
        ),
      }
  }
}

/** Too far from the plan to be the same evening, also around midnight. */
export function isAnotherDay(startsAt: Date, now: Date) {
  return Math.abs(now.getTime() - startsAt.getTime()) > 12 * 3_600_000
}

/** Late entry covers the break that follows its last level. */
export function isLateRegOpen(
  levels: Level[],
  clockLevel: number,
  lateRegLevels: number,
) {
  return levelNumber(levels, clockLevel) <= lateRegLevels
}

/** Milliseconds until the next break starts, or null when none is left. */
export function timeToBreak(levels: Level[], reading: ClockReading) {
  if (levels[reading.level]?.kind === 'break') return 0
  const next = levels.findIndex(
    (level, index) => index > reading.level && level.kind === 'break',
  )
  if (next === -1) return null
  return levels
    .slice(reading.level + 1, next)
    .reduce((total, level) => total + durationMs(level), reading.remainingMs)
}

/**
 * When each level starts if nobody touches the clock from here on, given that
 * level `first` starts at `at`. Null for the levels before it.
 */
export function startTimes(levels: Level[], first: number, at: Date) {
  let start = at.getTime()
  return levels.map((level, index) => {
    if (index < first) return null
    const starts = new Date(start)
    start += durationMs(level)
    return starts
  })
}

/** The start times of what is still to come, while a game runs. */
export function nextStartTimes(
  levels: Level[],
  reading: ClockReading,
  now: Date,
) {
  return startTimes(
    levels,
    reading.level + 1,
    new Date(now.getTime() + reading.remainingMs),
  )
}

export function formatClock(ms: number) {
  const seconds = Math.ceil(ms / 1000)
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}
