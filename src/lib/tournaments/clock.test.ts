import { describe, expect, it } from 'vitest'
import {
  applyClockAction,
  formatClock,
  isAnotherDay,
  isLateRegOpen,
  nextStartTimes,
  readClock,
  startTimes,
  timeToBreak,
} from './clock'
import type { Level } from './levels'

const blinds = (bigBlind: number, minutes: number): Level => ({
  kind: 'blinds',
  smallBlind: bigBlind / 2,
  bigBlind,
  ante: 0,
  minutes,
})
const levels: Level[] = [
  blinds(100, 10),
  blinds(200, 10),
  { kind: 'break', minutes: 5 },
  blinds(400, 10),
]
const at = (minutes: number) => new Date(minutes * 60_000)
const min = (minutes: number) => minutes * 60_000
const started = { level: 0, elapsedMs: 0, runningSince: at(0) }

describe('readClock', () => {
  it.each([
    [0, 0, 10],
    [9, 0, 1],
    [10, 1, 10],
    [22, 2, 3],
    [30, 3, 5],
  ])('after %i minutes is on level index %i', (now, level, remaining) => {
    expect(readClock(levels, started, at(now))).toMatchObject({
      level,
      remainingMs: min(remaining),
    })
  })

  it('stays at zero on the last level instead of running off the end', () => {
    expect(readClock(levels, started, at(500))).toMatchObject({
      level: 3,
      remainingMs: 0,
    })
  })

  it('does not go backwards for a screen whose clock is behind', () => {
    const state = { level: 0, elapsedMs: 0, runningSince: at(5) }
    expect(readClock(levels, state, at(4)).remainingMs).toBe(min(10))
  })
})

describe('applyClockAction', () => {
  it('keeps the time left through a pause that lasts several levels', () => {
    const paused = applyClockAction(levels, started, { type: 'pause' }, at(12))
    const resumed = applyClockAction(levels, paused, { type: 'start' }, at(90))
    expect(readClock(levels, resumed, at(91))).toMatchObject({
      level: 1,
      remainingMs: min(7),
    })
  })

  it('starting a running clock changes nothing on screen', () => {
    const again = applyClockAction(levels, started, { type: 'start' }, at(3))
    expect(readClock(levels, again, at(4)).remainingMs).toBe(min(6))
  })

  it('moves to a level with its full time, and keeps running', () => {
    const moved = applyClockAction(
      levels,
      started,
      { type: 'goTo', level: 3 },
      at(4),
    )
    expect(readClock(levels, moved, at(5))).toMatchObject({
      level: 3,
      remainingMs: min(9),
      running: true,
    })
  })

  it('adds time beyond the length of the level', () => {
    const more = applyClockAction(
      levels,
      started,
      { type: 'addTime', ms: min(5) },
      at(1),
    )
    expect(readClock(levels, more, at(1)).remainingMs).toBe(min(14))
  })

  it('removing more time than is left moves on to the next level', () => {
    const less = applyClockAction(
      levels,
      started,
      { type: 'addTime', ms: -min(60) },
      at(1),
    )
    expect(readClock(levels, less, at(1))).toMatchObject({
      level: 1,
      remainingMs: min(10),
    })
  })
})

it('late registration lasts through the break after its last level', () => {
  expect([0, 1, 2, 3].map((level) => isLateRegOpen(levels, level, 2))).toEqual([
    true,
    true,
    true,
    false,
  ])
  expect(isLateRegOpen(levels, 0, 0)).toBe(false)
})

it('counts down to the next break across levels', () => {
  const reading = (now: number) => readClock(levels, started, at(now))
  expect(timeToBreak(levels, reading(4))).toBe(min(16))
  expect(timeToBreak(levels, reading(21))).toBe(0)
  expect(timeToBreak(levels, reading(26))).toBeNull()
})

it('formats time, rounding up so a level ends at 00:00', () => {
  expect(formatClock(1)).toBe('00:01')
  expect(formatClock(min(9) + 59_000)).toBe('09:59')
  expect(formatClock(min(65))).toBe('1:05:00')
})

describe('start times', () => {
  it('plans the evening from its start', () => {
    expect(startTimes(levels, 0, at(0))).toEqual([
      at(0),
      at(10),
      at(20),
      at(25),
    ])
  })

  it('moves with the clock, and forgets what was played', () => {
    // Four minutes into level 2, and paused: it still has six to go.
    const reading = readClock(
      levels,
      { level: 1, elapsedMs: min(4), runningSince: null },
      at(100),
    )
    expect(nextStartTimes(levels, reading, at(100))).toEqual([
      null,
      null,
      at(106),
      at(111),
    ])
  })
})

it('asks about the day only when the plan is not about this evening', () => {
  const planned = new Date('2027-01-08T19:00:00Z')
  expect(isAnotherDay(planned, new Date('2027-01-08T14:00:00Z'))).toBe(false)
  expect(isAnotherDay(planned, new Date('2027-01-09T00:30:00Z'))).toBe(false)
  expect(isAnotherDay(planned, new Date('2027-01-01T19:00:00Z'))).toBe(true)
  expect(isAnotherDay(planned, new Date('2027-01-15T19:00:00Z'))).toBe(true)
})
