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

/**
 * Doing well in a big field counts for more: 10 × √players ÷ √place. The
 * winner of a 9-player game gets 30 points, third place 17.
 */
export function pointsFor(place: number, players: number) {
  return Math.round((10 * Math.sqrt(players)) / Math.sqrt(place))
}

export function calculateLeaderboard(results: readonly GameResult[]) {
  const fieldSizes = new Map<string, number>()
  for (const { tournamentId } of results)
    fieldSizes.set(tournamentId, (fieldSizes.get(tournamentId) ?? 0) + 1)

  const rows = [...Map.groupBy(results, (result) => result.personKey)].map(
    ([key, played]) => {
      const sum = (value: (result: GameResult) => number) =>
        played.reduce((total, result) => total + value(result), 0)
      return {
        key,
        name: played[0]?.name ?? '',
        image: played[0]?.image ?? null,
        games: played.length,
        wins: played.filter((result) => result.place === 1).length,
        knockouts: sum((result) => result.knockouts),
        wonCents: sum((result) => result.wonCents),
        points: sum((result) =>
          pointsFor(result.place, fieldSizes.get(result.tournamentId) ?? 1),
        ),
      }
    },
  )
  const sorted = rows.toSorted(
    (a, b) =>
      b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name),
  )
  // Equal points share a rank: 1, 2, 2, 4.
  return sorted.map((row) => ({
    ...row,
    rank: sorted.findIndex((other) => other.points === row.points) + 1,
  }))
}

export type LeaderboardRow = ReturnType<typeof calculateLeaderboard>[number]
