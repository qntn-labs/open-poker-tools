import { z } from 'zod'
import { ordinal, plural } from '#/lib/format'

/** How a place turns into points. */
export const SYSTEMS = {
  field: 'Bigger games count more',
  beaten: 'One point per player you beat',
  places: 'Fixed points per place',
} as const
export type System = keyof typeof SYSTEMS

/** What decides between people with equal points. */
export const TIEBREAKERS = {
  wins: 'Most wins',
  podiums: 'Most top 3 places',
  knockouts: 'Most knockouts',
  won: 'Most money won',
  games: 'Most games played',
} as const
export type Tiebreaker = keyof typeof TIEBREAKERS
export const MAX_TIEBREAKERS = 3

/** Lists to start from. Anyone can change the numbers. */
export const POINT_LISTS = {
  top6: { label: 'Top 6', points: [10, 7, 5, 3, 2, 1] },
  top10: { label: 'Top 10', points: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1] },
} as const

const keysOf = <K extends string>(labels: Record<K, string>) =>
  Object.keys(labels) as [K, ...K[]]
const points = z.number().int().min(0).max(10_000)

export const scoringSchema = z
  .object({
    system: z.enum(keysOf(SYSTEMS)),
    /** For the system "places", from the winner down. */
    places: z.array(points).max(50, 'Give points to at most 50 places'),
    /** On top of the place, for everyone who played. */
    playing: points,
    /** On top of the place, for each player knocked out. */
    knockout: points,
    /** Only the best results of a person count. Null counts all. */
    best: z.number().int().min(1).max(500).nullable(),
    tiebreakers: z.array(z.enum(keysOf(TIEBREAKERS))).max(MAX_TIEBREAKERS),
  })
  .refine((value) => value.system !== 'places' || value.places.length > 0, {
    message: 'Give points to at least one place',
    path: ['places'],
  })
export type Scoring = z.output<typeof scoringSchema>

export const DEFAULT_SCORING: Scoring = {
  system: 'field',
  places: [],
  playing: 0,
  knockout: 0,
  best: null,
  tiebreakers: ['wins'],
}

/** "10, 7, 5" to numbers. Null when it is something else. */
export function parsePlaces(text: string) {
  const parts = text.split(/[\s,;]+/).filter(Boolean)
  return parts.every((part) => /^\d{1,5}$/.test(part))
    ? parts.map(Number)
    : null
}

export function pointsFor(
  scoring: Scoring,
  result: { place: number; players: number; knockouts: number },
) {
  const { place, players, knockouts } = result
  const forPlace = {
    // Winning against 8 others is worth 30, and third place 17.
    field: Math.round((10 * Math.sqrt(players)) / Math.sqrt(place)),
    beaten: players - place,
    places: scoring.places[place - 1] ?? 0,
  }[scoring.system]
  return forPlace + scoring.playing + scoring.knockout * knockouts
}

/** The rules in words, for the people who play by them. */
export function describeScoring(scoring: Scoring) {
  const { system, places, playing, knockout, best, tiebreakers } = scoring
  const lines = [
    {
      field:
        'Each game gives 10 × √players ÷ √place points. Winning against 8 others is worth 30, and third place 17.',
      beaten:
        'Each game gives a point for every player who finished below you.',
      places: `Each game gives ${places
        .map((value, index) => `${ordinal(index + 1)} ${value}`)
        .join(', ')}.`,
    }[system],
  ]
  if (playing > 0) lines.push(`Playing gives ${plural(playing, 'point')}.`)
  if (knockout > 0) {
    lines.push(`Each knockout gives ${plural(knockout, 'point')}.`)
  }
  if (best !== null) {
    lines.push(
      best === 1
        ? 'Only your best game counts.'
        : `Only your best ${best} games count.`,
    )
  }
  if (tiebreakers.length > 0) {
    const order = tiebreakers
      .map((key) => TIEBREAKERS[key].toLowerCase())
      .join(', then ')
    lines.push(`Equal points? It goes by ${order}.`)
  }
  return lines
}
