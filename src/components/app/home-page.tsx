import { Link, getRouteApi } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { PageHeader, useViewer } from '#/components/layout/app-shell'
import { TournamentList } from '#/components/tournaments/tournament-list'
import { Button } from '#/components/ui/button'
import { Empty, Section } from '#/components/ui/section'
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
  return viewer ? <Dashboard name={viewer.username} /> : <Welcome />
}

function Dashboard({ name }: { name: string }) {
  const { mine, invited, series, open } = route.useLoaderData()
  const upcoming = mine
    .filter(
      (row) =>
        row.status === 'scheduled' ||
        row.status === 'running' ||
        (row.status === 'canceled' && row.startsAt > new Date()),
    )
    .toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
  return (
    <>
      <PageHeader title={`Hello, ${name}`}>
        <Button asChild>
          <Link to="/tournaments/new">
            <Plus /> New game
          </Link>
        </Button>
      </PageHeader>
      <div className="grid grid-cols-1 gap-9">
        {invited.length > 0 && (
          <Section title="You are invited">
            <TournamentList rows={invited} />
          </Section>
        )}
        <Section title="Your next games">
          {upcoming.length > 0 ? (
            <TournamentList rows={upcoming} />
          ) : (
            <Empty>
              Nothing planned. Create a game, or ask a friend for the link to
              theirs.
            </Empty>
          )}
        </Section>
        {series.length > 0 && (
          <Section title="In your series">
            <TournamentList rows={series} />
          </Section>
        )}
        {open.length > 0 && (
          <Section title="Open to everyone">
            <TournamentList rows={open.slice(0, 5)} />
          </Section>
        )}
      </div>
    </>
  )
}

function Welcome() {
  const { open } = route.useLoaderData()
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

      {open.length > 0 && (
        <Section title="Games you can join">
          <TournamentList rows={open.slice(0, 5)} />
        </Section>
      )}
    </div>
  )
}
