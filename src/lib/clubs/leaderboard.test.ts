import { expect, it } from 'vitest'
import { calculateLeaderboard, pointsFor } from './leaderboard'

const game = (tournamentId: string, ...names: string[]) =>
  names.map((name, index) => ({
    tournamentId,
    personKey: name,
    name,
    image: null,
    place: index + 1,
    knockouts: index === 0 ? names.length - 1 : 0,
    wonCents: index === 0 ? 1000 : 0,
  }))

it('gives more points for a better place and a bigger field', () => {
  expect([1, 2, 3].map((place) => pointsFor(place, 9))).toEqual([30, 21, 17])
  expect(pointsFor(1, 16)).toBe(40)
})

it('adds up every game of a person, and shares a rank on equal points', () => {
  const board = calculateLeaderboard([
    ...game('one', 'Ana', 'Bo', 'Cy', 'Di'),
    ...game('two', 'Bo', 'Ana', 'Di', 'Cy'),
  ])
  expect(board.map(({ name, rank, points }) => [name, rank, points])).toEqual([
    ['Ana', 1, 34],
    ['Bo', 1, 34],
    ['Cy', 3, 22],
    ['Di', 3, 22],
  ])
  expect(board[0]).toMatchObject({
    games: 2,
    wins: 1,
    knockouts: 3,
    wonCents: 1000,
  })
})
