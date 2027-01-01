import { Link, getRouteApi } from '@tanstack/react-router'
import { Play, Plus } from 'lucide-react'
import { PageHeader, useViewer } from '#/components/layout/app-shell'
import { TournamentList } from '#/components/tournaments/tournament-list'
import { Button } from '#/components/ui/button'
import { LocalTime } from '#/components/ui/local-time'
import { Empty, Section } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import type { Viewer } from '#/lib/auth/viewer'
import { formatMoney, ordinal, plural } from '#/lib/format'
import type { Home } from '#/lib/home/home.server'
import {
  register,
  removeInvitation,
} from '#/lib/tournaments/tournaments.functions'
import { cn } from '#/lib/utils'

const route = getRouteApi('/_app/')
const TV_TITLE = 'A clock for the TV'
/** An evening as the clock plans it, to show what the app does. */
const EXAMPLE = [
  ['19:00', '1', '25 / 50'],
  ['19:20', '2', '50 / 100'],
  ['19:40', '3', '75 / 150'],
  ['20:00', '4', '100 / 200'],
  ['20:20', 'Break', '15 min'],
  ['20:35', '5', '150 / 300'],
] as const

export function HomePage() {
  const viewer = useViewer()
  const home = route.useLoaderData()
  return viewer && home ? (
    <Dashboard home={home} viewer={viewer} />
  ) : (
    <Welcome />
  )
}

function Dashboard({
  home: { next, later, invited, series, played, mySeries },
  viewer,
}: {
  home: Home
  viewer: Viewer
}) {
  const quiet =
    !next && invited.length + series.length + played.length + later.length === 0
  return (
    <>
      <PageHeader title={`Hello, ${viewer.username}`}>
        {(next || !quiet) && (
          <Button asChild variant={next ? 'outline' : 'primary'}>
            <Link to="/tournaments/new">
              <Plus /> New game
            </Link>
          </Button>
        )}
      </PageHeader>
      <div className="grid grid-cols-1 gap-9 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="grid grid-cols-1 gap-9">
          {next && <NextGame game={next} />}
          {invited.length > 0 && (
            <Section title="You are invited">
              <Invitations rows={invited} userId={viewer.id} />
            </Section>
          )}
          {later.length > 0 && (
            <Section title="After that">
              <TournamentList rows={later} />
            </Section>
          )}
          {series.length > 0 && (
            <Section title="You can join">
              <TournamentList rows={series} />
            </Section>
          )}
          {quiet && <FirstGame />}
          {!quiet && !next && invited.length + series.length === 0 && (
            <Empty>
              Nothing planned. Create a game, or ask a friend for the link to
              theirs.
            </Empty>
          )}
        </div>
        <div className="grid grid-cols-1 gap-9">
          {played.length > 0 && (
            <Section title="Latest results" aside={<All to="/tournaments" />}>
              <Results rows={played} />
            </Section>
          )}
          {mySeries.length > 0 && (
            <Section title="Your series" aside={<All to="/series" />}>
              <ul className="rows">
                {mySeries.map((row) => (
                  <li key={row.id}>
                    <Link
                      to="/series/$id"
                      params={{ id: row.id }}
                      className={rowClass}
                    >
                      <span className="min-w-0 truncate font-semibold">
                        {row.name}
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        {row.rank
                          ? `${ordinal(row.rank)} of ${row.players}`
                          : row.games > 0
                            ? plural(row.games, 'game')
                            : 'No games played'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </>
  )
}

const rowClass =
  '-mx-3 flex min-h-14 items-center justify-between gap-4 rounded-[10px] px-3 py-2.5 hover:bg-muted'

function All({ to }: { to: '/tournaments' | '/series' }) {
  return (
    <Link to={to} className="font-medium underline underline-offset-4">
      See all
    </Link>
  )
}

/** The one game that matters now, with the one thing to do about it. */
function NextGame({ game }: { game: NonNullable<Home['next']> }) {
  const live = game.status === 'running'
  const params = { id: game.id }
  return (
    <section className="panel grid gap-5 p-5">
      <div>
        <p
          className={cn(
            'text-sm font-medium',
            live ? 'text-primary' : 'text-muted-foreground',
          )}
        >
          {live ? 'Playing now' : 'Your next game'}
        </p>
        <h2 className="font-title mt-1 text-2xl break-words">{game.name}</h2>
        <p className="mt-2">
          <LocalTime date={game.startsAt} format="full" />
        </p>
        <p className="text-muted-foreground">
          {[
            [game.place, game.city].filter(Boolean).join(', '),
            game.maxPlayers
              ? `${game.players} of ${plural(game.maxPlayers, 'player')}`
              : plural(game.players, 'player'),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {game.me !== 'registered' && (
          <p className="mt-2 font-medium">
            {game.me === 'waitlisted'
              ? 'You are on the waiting list'
              : 'You have not joined it yourself'}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {game.manage && (
          <Button asChild size="lg">
            <Link to="/tournaments/$id/run" params={params}>
              <Play /> Run the game
            </Link>
          </Button>
        )}
        <Button asChild size="lg" variant={game.manage ? 'outline' : 'primary'}>
          <Link to="/tournaments/$id" params={params}>
            {live ? 'Follow the game' : 'Details'}
          </Link>
        </Button>
      </div>
    </section>
  )
}

function Invitations({
  rows,
  userId,
}: {
  rows: Home['invited']
  userId: string
}) {
  const { run, pending } = useAction()
  return (
    <ul className="rows">
      {rows.map((row) => (
        <li key={row.id} className="grid gap-3 py-3.5">
          <Link to="/tournaments/$id" params={{ id: row.id }}>
            <span className="block font-semibold break-words">{row.name}</span>
            <span className="text-muted-foreground">
              <LocalTime date={row.startsAt} />
              {row.city || row.place ? ` · ${row.city ?? row.place}` : ''}
              {' · '}
              {row.buyInCents
                ? formatMoney(row.buyInCents, row.currency)
                : 'Free'}
            </span>
          </Link>
          <div className="flex gap-2">
            <Button
              disabled={pending}
              aria-label={`Join ${row.name}`}
              onClick={() =>
                void run(
                  () => register({ data: { id: row.id } }),
                  `You joined ${row.name}`,
                )
              }
            >
              Join
            </Button>
            <Button
              variant="ghost"
              disabled={pending}
              aria-label={`Decline ${row.name}`}
              onClick={() =>
                void run(
                  () => removeInvitation({ data: { id: row.id, userId } }),
                  'Invitation declined',
                )
              }
            >
              Decline
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}

function Results({ rows }: { rows: Home['played'] }) {
  return (
    <ul className="rows">
      {rows.map(({ id, name, startsAt, me, winners, currency, players }) => (
        <li key={id}>
          <Link to="/tournaments/$id" params={{ id }} className={rowClass}>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{name}</span>
              <span className="block truncate text-sm text-muted-foreground">
                <LocalTime date={startsAt} format="date" />
                {me?.place !== 1 &&
                  winners.length > 0 &&
                  ` · ${winners.join(' and ')} won`}
              </span>
            </span>
            {me && (
              <span className="shrink-0 text-right leading-tight">
                <span className="block font-semibold">
                  {ordinal(me.place)} of {players}
                </span>
                {me.wonCents > 0 && (
                  <span className="text-sm text-muted-foreground">
                    {formatMoney(me.wonCents, currency)}
                  </span>
                )}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** For someone who just made an account. */
function FirstGame() {
  return (
    <section className="panel grid justify-items-start gap-4 p-5">
      <div>
        <h2 className="font-title text-2xl">Plan your first game</h2>
        <p className="mt-2 text-muted-foreground">
          Pick a day and a buy-in, then send the link to your friends. To join a
          game of someone else, open the link they sent you.
        </p>
      </div>
      <Button asChild size="lg">
        <Link to="/tournaments/new">
          <Plus /> New game
        </Link>
      </Button>
    </section>
  )
}

function Welcome() {
  return (
    <div className="grid gap-16 py-4 sm:py-10">
      <section className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h1 className="font-title text-4xl leading-[1.1] sm:text-5xl">
            Run poker night from your phone
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">
            Players join with a link. You tap who buys in and who is out. The
            blinds, the places and the payouts work themselves out.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/sign-up">Create an account</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/equity">Try the equity calculator</Link>
            </Button>
          </div>
        </div>
        <div>
          <h2 className="font-title text-lg">A Friday evening, planned</h2>
          <table className="mt-3 w-full text-left">
            <thead className="text-sm text-muted-foreground *:*:pb-1.5 *:*:font-normal">
              <tr>
                <th>Starts</th>
                <th>Level</th>
                <th className="text-right">Blinds</th>
              </tr>
            </thead>
            <tbody className="rows">
              {EXAMPLE.map(([time, level, blinds]) => (
                <tr
                  key={time}
                  className={cn(
                    '*:py-2.5 *:first:font-semibold *:last:text-right *:last:font-semibold',
                    level === 'Break' && 'font-semibold text-primary',
                  )}
                >
                  <td>{time}</td>
                  <td>{level}</td>
                  <td>{blinds}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-8 border-t border-rule pt-8 sm:grid-cols-3">
        {[
          [
            TV_TITLE,
            'Type an eight letter code on any screen. It shows the blinds, the time left, the next level and the prizes.',
          ],
          [
            'One tap when someone is out',
            'Places, bounties and re-entries stay right, even when you undo a mistake.',
          ],
          [
            'Friends without an account',
            'Add them by name on the night. They count like everyone else.',
          ],
        ].map(([title, text]) => (
          <div key={title}>
            <h2 className="font-title text-lg">{title}</h2>
            <p className="mt-2 text-muted-foreground">{text}</p>
            {title === TV_TITLE && (
              <Link
                to="/tv"
                className="mt-2 inline-block font-medium text-primary underline underline-offset-4"
              >
                Show a clock on this screen
              </Link>
            )}
          </div>
        ))}
      </section>
    </div>
  )
}
