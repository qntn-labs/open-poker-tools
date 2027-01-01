import { describe, expect, it } from 'vitest'
import { adviseSeating, drawSeats, findSeat, groupByTable } from './seating'

const ids = (count: number) =>
  Array.from({ length: count }, (_, index) => `p${index}`)
/** tables(3, 1) is three players at table 1 and one at table 2. */
const tables = (...sizes: number[]) =>
  sizes.flatMap((size, table) =>
    ids(size).map((id, index) => ({
      playerId: `${table + 1}-${id}`,
      table: table + 1,
      seat: index + 1,
    })),
  )
const sizes = (seated: Parameters<typeof groupByTable>[0]) =>
  groupByTable(seated).map(({ players }) => players.length)

describe('drawSeats', () => {
  it.each([
    [9, [9]],
    [10, [5, 5]],
    [20, [7, 7, 6]],
  ])('spreads %i players over full-ring tables', (count, expected) => {
    const seated = drawSeats(ids(count), 9)
    expect(sizes(seated)).toEqual(expected)
    expect(new Set(seated.map((s) => `${s.table}/${s.seat}`)).size).toBe(count)
    expect(new Set(seated.map((s) => s.playerId)).size).toBe(count)
  })
})

describe('findSeat', () => {
  it('fills the shortest table', () => {
    expect(findSeat(tables(4, 3), 6, () => 0)).toEqual({ table: 2, seat: 4 })
  })
  it('opens a new table when all are full', () => {
    expect(findSeat(tables(6, 6), 6)).toEqual({ table: 3, seat: 1 })
  })
})

describe('adviseSeating', () => {
  it('breaks a table as soon as everyone fits on the others', () => {
    const seated = tables(6, 5, 1)
    const advice = adviseSeating(seated, 6)
    expect(advice).toMatchObject({
      type: 'break',
      table: 3,
      moves: [{ playerId: '3-p0', table: 2, seat: 6 }],
    })
    expect(adviseSeating(tables(6, 6, 1), 6)).toMatchObject({
      type: 'balance',
    })
  })
  it('gives every player of a broken table a seat of their own', () => {
    const advice = adviseSeating(tables(4, 4, 4), 6)
    if (advice?.type !== 'break') throw new Error('Expected a table to break')
    const kept = tables(4, 4)
    expect(sizes([...kept, ...advice.moves])).toEqual([6, 6])
    const seats = [...kept, ...advice.moves].map((s) => `${s.table}/${s.seat}`)
    expect(new Set(seats).size).toBe(12)
  })
  it('accepts a difference of one, and moves a player for two', () => {
    expect(adviseSeating(tables(6, 5), 6)).toBeNull()
    expect(adviseSeating(tables(6, 4), 6)).toEqual({
      type: 'balance',
      from: 1,
      to: { table: 2, seat: 5 },
    })
  })
  it('has nothing to say about one table, or none', () => {
    expect(adviseSeating(tables(2), 6)).toBeNull()
    expect(adviseSeating([], 6)).toBeNull()
  })
})
