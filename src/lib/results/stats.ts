export type PlayedGame = {
  id: string
  name: string
  startsAt: Date
  currency: string
  club: { id: string; name: string } | null
  place: number
  players: number
  knockouts: number
  spentCents: number
  wonCents: number
}

/** What a list of results comes down to. */
export function summarize(games: readonly PlayedGame[]) {
  const sum = (value: (game: PlayedGame) => number) =>
    games.reduce((total, game) => total + value(game), 0)
  return {
    games: games.length,
    wins: games.filter((game) => game.place === 1).length,
    paid: games.filter((game) => game.wonCents > 0).length,
    knockouts: sum((game) => game.knockouts),
    /** Amounts in different currencies cannot be added up. */
    money: [...Map.groupBy(games, (game) => game.currency)]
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
export function runningTotal(games: readonly PlayedGame[], currency: string) {
  let total = 0
  return games
    .filter((game) => game.currency === currency)
    .toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .map(({ id, name, startsAt, wonCents, spentCents }) => {
      total += wonCents - spentCents
      return { id, name, startsAt, cents: wonCents - spentCents, total }
    })
}
