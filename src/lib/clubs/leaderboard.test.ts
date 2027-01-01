import { expect, it } from 'vitest'
import { calculateLeaderboard } from './leaderboard'
import { DEFAULT_SCORING } from './scoring'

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
const ranks = (board: ReturnType<typeof calculateLeaderboard>) =>
  board.map(({ name, rank, points }) => [name, rank, points])

it('adds up every game of a person, and shares a rank when all is equal', () => {
  const board = calculateLeaderboard([
    ...game('one', 'Ana', 'Bo', 'Cy', 'Di'),
    ...game('two', 'Bo', 'Ana', 'Di', 'Cy'),
  ])
  expect(ranks(board)).toEqual([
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

it('counts only the best results, and breaks a tie in the chosen order', () => {
  const games = [
    ...game('one', 'Ana', 'Bo', 'Cy'),
    ...game('two', 'Bo', 'Ana', 'Cy'),
    ...game('three', 'Cy', 'Bo', 'Ana'),
  ]
  const scoring = {
    ...DEFAULT_SCORING,
    system: 'places' as const,
    places: [5, 3, 1],
    best: 1,
    tiebreakers: [],
  }
  expect(ranks(calculateLeaderboard(games, scoring))).toEqual([
    ['Ana', 1, 5],
    ['Bo', 1, 5],
    ['Cy', 1, 5],
  ])
  const late = [...games, ...game('four', 'Di', 'Cy')]
  expect(
    ranks(
      calculateLeaderboard(late, {
        ...scoring,
        tiebreakers: ['wins', 'podiums'],
      }),
    ),
  ).toEqual([
    ['Cy', 1, 5],
    ['Ana', 2, 5],
    ['Bo', 2, 5],
    ['Di', 4, 5],
  ])
})
