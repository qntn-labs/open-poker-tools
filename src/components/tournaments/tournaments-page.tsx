import { Link, getRouteApi } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { PageHeader } from '#/components/layout/app-shell'
import { Button } from '#/components/ui/button'
import { Empty, Section } from '#/components/ui/section'
import { TournamentList } from './tournament-list'

const route = getRouteApi('/_app/tournaments/')

export function TournamentsPage() {
  const { mine, invited, series, open } = route.useLoaderData()
  const current = mine.filter((row) => row.status !== 'finished')
  const past = mine.filter((row) => row.status === 'finished')
  return (
    <>
      <PageHeader title="Games">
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
        {current.length > 0 && (
          <Section title="Yours">
            <TournamentList
              rows={current.toSorted(
                (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
              )}
            />
          </Section>
        )}
        {series.length > 0 && (
          <Section title="In your series">
            <TournamentList rows={series} />
          </Section>
        )}
        <Section title="Open to everyone">
          {open.length > 0 ? (
            <TournamentList rows={open} />
          ) : (
            <Empty>No public tournaments are coming up.</Empty>
          )}
        </Section>
        {past.length > 0 && (
          <Section title="Played">
            <TournamentList rows={past} />
          </Section>
        )}
      </div>
    </>
  )
}
