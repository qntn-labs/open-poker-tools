export type Period = { key: string; label: string }
type Game = { seasonId: string | null; startsAt: Date; timeZone: string | null }

const ALL: Period = { key: 'all', label: 'All time' }

/** A game that runs past midnight on New Year's Eve counts for the old year. */
function yearOf({ startsAt, timeZone }: Game) {
  return new Intl.DateTimeFormat('en', {
    year: 'numeric',
    timeZone: timeZone ?? 'UTC',
  }).format(startsAt)
}

/** What a ranking can be about, in the order people look for it. */
export function listPeriods(
  seasons: ReadonlyArray<{ id: string; name: string }>,
  games: readonly Game[],
): Period[] {
  const years = [...new Set(games.map(yearOf))].toSorted().toReversed()
  return [
    ...seasons.map(({ id, name }) => ({ key: id, label: name })),
    ...years.map((year) => ({ key: year, label: year })),
    ALL,
  ]
}

/** The period that was asked for, or the newest season, or everything. */
export function pickPeriod(periods: readonly Period[], key?: string): Period {
  return (
    periods.find((period) => period.key === key) ??
    (periods[0] && !/^\d{4}$/.test(periods[0].key) ? periods[0] : ALL)
  )
}

export function isInPeriod(game: Game, { key }: Pick<Period, 'key'>) {
  return key === ALL.key || game.seasonId === key || yearOf(game) === key
}
