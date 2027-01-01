type Money = {
  id: string
  name: string
  startsAt: Date
  currency: string
  club: { id: string; name: string } | null
  spentCents: number
  wonCents: number
}
export type CashResult = Money & { kind: 'cash' }
export type PlayedGame = Money & {
  kind: 'tournament'
  place: number
  players: number
  knockouts: number
}
export type Result = CashResult | PlayedGame

/** What a list of results comes down to. */
export function summarize(results: readonly Result[]) {
  const games = results.filter((result) => result.kind === 'tournament')
  return {
    cashGames: results.length - games.length,
    games: games.length,
    wins: games.filter((game) => game.place === 1).length,
    paid: games.filter((game) => game.wonCents > 0).length,
    knockouts: games.reduce((total, game) => total + game.knockouts, 0),
    /** Amounts in different currencies cannot be added up. */
    money: [...Map.groupBy(results, (game) => game.currency)]
      .map(([currency, played]) => {
        const total = (key: 'spentCents' | 'wonCents') =>
          played.reduce((cents, game) => cents + game[key], 0)
        const spentCents = total('spentCents')
        const wonCents = total('wonCents')
        return {
          currency,
          games: played.length,
          spentCents,
          wonCents,
          netCents: wonCents - spentCents,
        }
      })
      .toSorted((a, b) => b.games - a.games),
  }
}

/** Ahead or behind after each game in one currency, oldest first. */
export function runningTotal(results: readonly Result[], currency: string) {
  let total = 0
  return results
    .filter((game) => game.currency === currency)
    .toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .map(({ id, name, startsAt, wonCents, spentCents }) => {
      total += wonCents - spentCents
      return { id, name, startsAt, cents: wonCents - spentCents, total }
    })
}
