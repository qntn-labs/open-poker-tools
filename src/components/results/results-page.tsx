import { Link, getRouteApi } from '@tanstack/react-router'
import { PageHeader } from '#/components/layout/app-shell'
import { Button } from '#/components/ui/button'
import { LocalTime } from '#/components/ui/local-time'
import { Empty, Section } from '#/components/ui/section'
import { formatMoney, ordinal } from '#/lib/format'
import { runningTotal, summarize } from '#/lib/results/stats'
import type { Result } from '#/lib/results/stats'
import { Figures } from './figures'
import { MoneyChart, signed } from './money-chart'

const route = getRouteApi('/_app/results')

/** What only you see: your own games and your own money. */
export function ResultsPage() {
  const all = route.useLoaderData()
  const { club: clubId } = route.useSearch()
  const clubs = [
    ...new Map(
      all.flatMap(({ club }) => (club ? [[club.id, club] as const] : [])),
    ).values(),
  ].toSorted((a, b) => a.name.localeCompare(b.name))
  const club = clubs.find((row) => row.id === clubId)
  const games = club ? all.filter((game) => game.club?.id === club.id) : all
  const { money, ...totals } = summarize(games)
  return (
    <>
      <PageHeader
        title="Your results"
        intro="Every game you finished. Only you see this page."
      />
      {all.length === 0 ? (
        <Empty>
          Nothing yet. Your first finished game shows up here by itself.
        </Empty>
      ) : (
        <div className="grid max-w-3xl grid-cols-1 gap-9">
          {clubs.length > 0 && (
            <nav aria-label="Results of" className="flex flex-wrap gap-2">
              {[null, ...clubs].map((row) => (
                <Button
                  key={row?.id ?? 'all'}
                  asChild
                  variant="outline"
                  size="sm"
                  className={
                    row?.id === club?.id
                      ? 'border-primary text-primary'
                      : undefined
                  }
                >
                  <Link
                    to="/results"
                    search={{ club: row?.id }}
                    aria-current={row?.id === club?.id ? 'true' : undefined}
                  >
                    {row?.name ?? 'All games'}
                  </Link>
                </Button>
              ))}
            </nav>
          )}
          {totals.games > 0 && (
            <Figures
              rows={[
                ['Games', totals.games],
                ['Wins', totals.wins],
                ['In the money', totals.paid],
                ['Knockouts', totals.knockouts],
              ]}
            />
          )}
          {money.map(({ currency, spentCents, wonCents }) =>
            spentCents + wonCents > 0 ? (
              <Section
                key={currency}
                title={money.length > 1 ? `Money in ${currency}` : 'Money'}
              >
                <MoneyChart
                  key={club?.id}
                  points={runningTotal(games, currency)}
                  currency={currency}
                />
                <p className="mt-3 text-muted-foreground">
                  {formatMoney(wonCents, currency)} won,{' '}
                  {formatMoney(spentCents, currency)} paid in.
                </p>
              </Section>
            ) : null,
          )}
          <Section title="Games" aside={games.length}>
            <ul className="rows">
              {games.map((game) => (
                <GameRow key={game.id} game={game} />
              ))}
            </ul>
          </Section>
        </div>
      )}
    </>
  )
}

function GameRow({ game }: { game: Result }) {
  const net = game.wonCents - game.spentCents
  return (
    <li>
      <Link
        to={game.kind === 'cash' ? '/cash/$id' : '/tournaments/$id'}
        params={{ id: game.id }}
        className="-mx-3 flex items-center justify-between gap-4 rounded-[10px] px-3 py-3 hover:bg-muted"
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">{game.name}</span>
          <span className="block truncate text-sm text-muted-foreground">
            <LocalTime date={game.startsAt} format="date" />
            {game.club && ` · ${game.club.name}`}
          </span>
        </span>
        <span className="shrink-0 text-right leading-tight">
          <span className="block font-semibold">
            {game.kind === 'cash'
              ? 'Cash game'
              : `${ordinal(game.place)} of ${game.players}`}
          </span>
          {game.spentCents + game.wonCents > 0 && (
            <span className="text-sm text-muted-foreground">
              {signed(net, game.currency)}
            </span>
          )}
        </span>
      </Link>
    </li>
  )
}
