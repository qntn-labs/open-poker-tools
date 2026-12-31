import { Link, getRouteApi } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { PageHeader, useViewer } from '#/components/layout/app-shell'
import { PlayingCard } from '#/components/poker/playing-card'
import { TournamentList } from '#/components/tournaments/tournament-list'
import { Button } from '#/components/ui/button'
import { Empty, Section } from '#/components/ui/section'
import { parseCards } from '#/lib/poker/cards'

const route = getRouteApi('/_app/')
const FAN = parseCards('AsKhQdJcTs') ?? []

export function HomePage() {
  const viewer = useViewer()
  return viewer ? <Dashboard name={viewer.username} /> : <Welcome />
}

function Dashboard({ name }: { name: string }) {
  const { mine, invited, open } = route.useLoaderData()
  const upcoming = mine
    .filter((row) => row.status !== 'finished')
    .toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
  return (
    <>
      <PageHeader title={`Hello, ${name}`}>
        <Button asChild>
          <Link to="/tournaments/new">
            <Plus /> New tournament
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
              Nothing planned. Create a tournament, or join one below.
            </Empty>
          )}
        </Section>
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
          <h1 className="font-hand text-4xl leading-[1.05] sm:text-6xl">
            Run poker night from your phone
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">
            Players sign up with a link. You tap who buys in and who is out. The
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
        <div aria-hidden className="flex justify-center pb-6">
          {FAN.map((card, index) => (
            <PlayingCard
              key={card}
              card={card}
              className="-ml-7 w-20 origin-bottom first:ml-0 sm:-ml-12 sm:w-34 sm:first:ml-0"
              {...fanStyle(index)}
            />
          ))}
        </div>
      </section>

      <section className="grid gap-8 border-t-2 border-outline pt-8 sm:grid-cols-3">
        {[
          [
            'A clock for the TV',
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
            <h2 className="font-hand text-xl">{title}</h2>
            <p className="mt-2 text-muted-foreground">{text}</p>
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

function fanStyle(index: number) {
  const turn = (index - 2) * 9
  return {
    style: {
      transform: `rotate(${turn}deg) translateY(${Math.abs(index - 2) ** 2 * 5}px)`,
    },
  }
}
