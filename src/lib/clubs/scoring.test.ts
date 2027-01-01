import { expect, it } from 'vitest'
import {
  DEFAULT_SCORING,
  describeScoring,
  parsePlaces,
  pointsFor,
} from './scoring'

const nine = (place: number, knockouts = 0) => ({
  place,
  players: 9,
  knockouts,
})

it('gives points by field size, players beaten, or place', () => {
  const places = [1, 2, 3, 9]
  const give = (scoring: Partial<typeof DEFAULT_SCORING>) =>
    places.map((place) =>
      pointsFor({ ...DEFAULT_SCORING, ...scoring }, nine(place)),
    )
  expect(give({})).toEqual([30, 21, 17, 10])
  expect(give({ system: 'beaten' })).toEqual([8, 7, 6, 0])
  expect(give({ system: 'places', places: [10, 5] })).toEqual([10, 5, 0, 0])
  expect(
    pointsFor({ ...DEFAULT_SCORING, playing: 2, knockout: 3 }, nine(1, 4)),
  ).toBe(44)
})

it('reads a list of points, and says the rules in words', () => {
  expect(parsePlaces(' 10, 7  5;3 ')).toEqual([10, 7, 5, 3])
  expect(parsePlaces('10, seven')).toBeNull()
  expect(
    describeScoring({
      system: 'places',
      places: [10, 5],
      playing: 1,
      knockout: 2,
      best: 8,
      tiebreakers: ['wins', 'won'],
    }),
  ).toEqual([
    'Each game gives 1st 10, 2nd 5.',
    'Playing gives 1 point.',
    'Each knockout gives 2 points.',
    'Only your best 8 games count.',
    'Equal points? It goes by most wins, then most money won.',
  ])
})
