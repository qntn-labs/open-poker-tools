import { Link, getRouteApi } from '@tanstack/react-router'
import { PageHeader, useViewer } from '#/components/layout/app-shell'
import { Figures } from '#/components/results/figures'
import { LocalTime } from '#/components/ui/local-time'
import { Section } from '#/components/ui/section'
import { formatMoney, ordinal, plural } from '#/lib/format'

const route = getRouteApi('/_app/clubs/$id/players/$key')

/** How one person does in a club, for the other members. */
export function ClubPlayerPage() {
  const { id, key } = route.useParams()
  const { club, name, totals, rankings, games } = route.useLoaderData()
  const viewer = useViewer()
  return (
    <>
      <PageHeader
        title={name}
        intro={
          <>
            In{' '}
            <Link
              to="/clubs/$id"
              params={{ id }}
              className="underline underline-offset-4"
            >
              {club.name}
            </Link>
            {viewer?.id === key && (
              <>
                .{' '}
                <Link to="/results" className="underline underline-offset-4">
                  See all your results
                </Link>
              </>
            )}
          </>
        }
      />
      <div className="grid max-w-3xl grid-cols-1 gap-9">
        <Figures
          rows={[
            ['Games', totals.games],
            ['Wins', totals.wins],
            ['Top 3', totals.podiums],
            ['Knockouts', totals.knockouts],
          ]}
        />
        <Section title="Rankings">
          <ul className="rows">
            {rankings.map((row) => (
              <li key={row.key}>
                <Link
                  to="/clubs/$id"
                  params={{ id }}
                  search={{ period: row.key }}
                  className="-mx-3 flex items-center justify-between gap-4 rounded-[10px] px-3 py-3 hover:bg-muted"
                >
                  <span className="min-w-0 truncate font-semibold">
                    {row.label}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {ordinal(row.rank)} of {row.players} ·{' '}
                    {plural(row.points, 'point')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Games" aside={games.length}>
          <ul className="rows">
            {games.map((game) => (
              <li key={game.id}>
                <Link
                  to="/tournaments/$id"
                  params={{ id: game.id }}
                  className="-mx-3 flex items-center justify-between gap-4 rounded-[10px] px-3 py-3 hover:bg-muted"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {game.name}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      <LocalTime date={game.startsAt} format="date" />
                    </span>
                  </span>
                  <span className="shrink-0 text-right leading-tight">
                    <span className="block font-semibold">
                      {ordinal(game.place)} of {game.players}
                    </span>
                    {game.wonCents > 0 && (
                      <span className="text-sm text-muted-foreground">
                        won {formatMoney(game.wonCents, game.currency)}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  )
}
