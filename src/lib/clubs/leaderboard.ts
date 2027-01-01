import { DEFAULT_SCORING, pointsFor } from './scoring'
import type { Scoring, Tiebreaker } from './scoring'

export type GameResult = {
  tournamentId: string
  /** The same for a person in every game: an account, or a guest's name. */
  personKey: string
  name: string
  image: string | null
  place: number
  knockouts: number
  wonCents: number
}

export function calculateLeaderboard(
  results: readonly GameResult[],
  scoring: Scoring = DEFAULT_SCORING,
) {
  const fieldSizes = new Map<string, number>()
  for (const { tournamentId } of results)
    fieldSizes.set(tournamentId, (fieldSizes.get(tournamentId) ?? 0) + 1)

  const rows = [...Map.groupBy(results, (result) => result.personKey)].map(
    ([key, played]) => {
      const sum = (value: (result: GameResult) => number) =>
        played.reduce((total, result) => total + value(result), 0)
      const points = played
        .map((result) =>
          pointsFor(scoring, {
            ...result,
            players: fieldSizes.get(result.tournamentId) ?? 1,
          }),
        )
        .toSorted((a, b) => b - a)
        .slice(0, scoring.best ?? undefined)
        .reduce((total, value) => total + value, 0)
      return {
        key,
        name: played[0]?.name ?? '',
        image: played[0]?.image ?? null,
        games: played.length,
        wins: played.filter((result) => result.place === 1).length,
        podiums: played.filter((result) => result.place <= 3).length,
        knockouts: sum((result) => result.knockouts),
        wonCents: sum((result) => result.wonCents),
        points,
      }
    },
  )
  type Row = (typeof rows)[number]
  const value: Record<Tiebreaker, (row: Row) => number> = {
    wins: (row) => row.wins,
    podiums: (row) => row.podiums,
    knockouts: (row) => row.knockouts,
    won: (row) => row.wonCents,
    games: (row) => row.games,
  }
  const compare = (a: Row, b: Row) =>
    b.points - a.points ||
    scoring.tiebreakers.reduce(
      (order, key) => order || value[key](b) - value[key](a),
      0,
    )
  const sorted = rows.toSorted(
    (a, b) => compare(a, b) || a.name.localeCompare(b.name),
  )
  // People who are equal in everything share a rank: 1, 2, 2, 4.
  return sorted.map((row) => ({
    ...row,
    rank: sorted.findIndex((other) => compare(other, row) === 0) + 1,
  }))
}
