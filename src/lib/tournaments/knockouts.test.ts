import { expect, it } from 'vitest'
import { impossibleKnockout, moveKnockout, possibleHitters } from './knockouts'
import type { Knockout } from './knockouts'

/** `b1a` is the first entry of b, knocked out by a. */
const order = (text: string): Knockout[] =>
  text.split(' ').map((row, index) => ({
    id: index + 1,
    playerId: row.charAt(0),
    entry: Number(row.charAt(1)),
    byPlayerId: row.charAt(2) || null,
  }))
const players = [
  { id: 'a', entries: 1 },
  { id: 'b', entries: 2 },
  { id: 'c', entries: 1 },
  { id: 'd', entries: 1 },
]
const ids = (rows: Knockout[] | null) => rows?.map((row) => row.id)

it('only lets someone with chips knock a player out', () => {
  const rows = order('c1a b1a b2d')
  const names = (index: number) =>
    possibleHitters(players, rows, index).map((player) => player.id)
  expect(names(0)).toEqual(['a', 'b', 'd'])
  // c is out, and b bought back in.
  expect(names(2)).toEqual(['a', 'd'])
  expect(impossibleKnockout(players, rows)).toBeUndefined()
  expect(impossibleKnockout(players, order('c1a b1c'))?.id).toBe(2)
  expect(impossibleKnockout(players, order('c1c'))?.id).toBe(1)
})

it('swaps two places, past a knockout that was bought back', () => {
  const rows = order('c1a b1a d1a b2a')
  expect(ids(moveKnockout(players, rows, 1, 'later'))).toEqual([2, 3, 1, 4])
  expect(ids(moveKnockout(players, rows, 3, 'earlier'))).toEqual([3, 1, 2, 4])
  expect(moveKnockout(players, rows, 1, 'earlier')).toBeNull()
  expect(moveKnockout(players, rows, 2, 'later')).toBeNull()
})

it('sees that a move would end a re-entry before the first entry', () => {
  const rows = order('c1a b1a b2a')
  const moved = moveKnockout(players, rows, 3, 'earlier') ?? []
  expect(impossibleKnockout(players, moved)).toBeDefined()
})
