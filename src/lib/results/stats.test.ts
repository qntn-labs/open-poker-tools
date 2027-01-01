import { expect, it } from 'vitest'
import { runningTotal, summarize } from './stats'
import type { PlayedGame } from './stats'

const game = (
  day: number,
  place: number,
  spentCents: number,
  wonCents: number,
  currency = 'EUR',
): PlayedGame => ({
  kind: 'tournament',
  id: `game-${day}`,
  name: 'Friday game',
  startsAt: new Date(2027, 0, day),
  currency,
  club: null,
  place,
  players: 8,
  knockouts: place === 1 ? 3 : 0,
  spentCents,
  wonCents,
})
// Newest first, as the page lists them.
const games = [
  game(3, 1, 1000, 5000, 'CHF'),
  game(2, 1, 2000, 9000),
  game(1, 5, 4000, 0),
]

it('adds up results, and keeps currencies apart', () => {
  expect(summarize(games)).toEqual({
    cashGames: 0,
    games: 3,
    wins: 2,
    paid: 2,
    knockouts: 6,
    money: [
      {
        currency: 'EUR',
        games: 2,
        spentCents: 6000,
        wonCents: 9000,
        netCents: 3000,
      },
      {
        currency: 'CHF',
        games: 1,
        spentCents: 1000,
        wonCents: 5000,
        netCents: 4000,
      },
    ],
  })
})

it('counts the money of a cash game, which has no place', () => {
  const { place: _place, ...evening } = game(4, 1, 5000, 1500)
  const summary = summarize([{ ...evening, kind: 'cash' }, ...games])
  expect(summary).toMatchObject({ games: 3, wins: 2, cashGames: 1 })
  expect(summary.money[0]).toMatchObject({ currency: 'EUR', netCents: -500 })
})

it('follows the money from the first game on', () => {
  expect(
    runningTotal(games, 'EUR').map(({ cents, total }) => [cents, total]),
  ).toEqual([
    [-4000, -4000],
    [7000, 3000],
  ])
})
