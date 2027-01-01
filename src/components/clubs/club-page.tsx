import { Link, getRouteApi, useLocation } from '@tanstack/react-router'
import { Plus, Trophy } from 'lucide-react'
import { PageHeader, useViewer } from '#/components/layout/app-shell'
import { TournamentList } from '#/components/tournaments/tournament-list'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { Empty, Section } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import {
  joinClub,
  removeClubMember,
  withdrawRequest,
} from '#/lib/clubs/clubs.functions'
import type { ClubPage as Page } from '#/lib/clubs/clubs.server'
import { plural } from '#/lib/format'
import { CashGames } from './cash-games'
import { InviteButton } from './invite'
import { Leaderboard } from './leaderboard'
import { Guests, Members, Requests } from './members'
import { Seasons } from './seasons'

const route = getRouteApi('/_app/clubs/$id/')

export function ClubPage() {
  const page = route.useLoaderData()
  const { club, location, can, games, played, memberCount } = page
  return (
    <>
      <PageHeader
        title={club.name}
        intro={
          <>
            <p>
              {[plural(memberCount, 'member'), location?.name, location?.city]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {club.description && (
              <p className="whitespace-pre-line">{club.description}</p>
            )}
          </>
        }
      >
        <HeaderActions page={page} />
      </PageHeader>
      <div className="grid grid-cols-1 gap-9 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid grid-cols-1 content-start gap-9">
          <Requests page={page} />
          <Section title="Next games" aside={games.length || undefined}>
            {games.length > 0 ? (
              <TournamentList rows={games} />
            ) : (
              <Empty>
                {can.manage
                  ? 'Nothing planned. Create a game, and the members hear about it.'
                  : 'Nothing planned.'}
              </Empty>
            )}
          </Section>
          <Ranking page={page} />
          <CashGames page={page} />
          <Champions page={page} />
          {played.length > 0 && (
            <Section title="Played" aside={played.length}>
              <TournamentList rows={played} />
            </Section>
          )}
        </div>
        <div className="grid grid-cols-1 content-start gap-9">
          <Members page={page} />
          <Guests page={page} />
          <Seasons page={page} />
          <Leave page={page} />
        </div>
      </div>
    </>
  )
}

function HeaderActions({ page }: { page: Page }) {
  const { club, can, waiting } = page
  const viewer = useViewer()
  const { invite } = route.useSearch()
  const href = useLocation({ select: (location) => location.href })
  const { run, pending } = useAction()
  if (can.manage) {
    return (
      <>
        <Button asChild>
          <Link to="/tournaments/new" search={{ club: club.id }}>
            <Plus /> New game
          </Link>
        </Button>
        <InviteButton page={page} />
        <Button asChild variant="outline">
          <Link to="/clubs/$id/edit" params={{ id: club.id }}>
            Edit
          </Link>
        </Button>
      </>
    )
  }
  if (waiting) {
    return (
      <>
        <p className="font-semibold">You asked to join</p>
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() =>
            void run(() => withdrawRequest({ data: { id: club.id } }))
          }
        >
          Withdraw
        </Button>
      </>
    )
  }
  if (!can.join) return null
  if (!viewer) {
    return (
      <Button asChild>
        <Link to="/sign-in" search={{ redirect: href }}>
          Sign in to join
        </Link>
      </Button>
    )
  }
  return (
    <Button
      disabled={pending}
      onClick={() =>
        void run(
          () => joinClub({ data: { id: club.id, invite } }),
          club.approval
            ? 'The organizers will answer you'
            : `You joined ${club.name}`,
        )
      }
    >
      {club.approval ? 'Ask to join' : 'Join this club'}
    </Button>
  )
}

function Champions({ page: { champions } }: { page: Page }) {
  if (champions.length === 0) return null
  return (
    <Section title="Champions">
      <ul className="rows">
        {champions.map(({ id, season, names }) => (
          <li key={id} className="flex items-center gap-3 py-2.5">
            <Trophy className="size-5 shrink-0 text-primary" />
            <span className="min-w-0 flex-1 font-semibold break-words">
              {names.join(' and ')}
            </span>
            <span className="text-muted-foreground">{season}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Ranking({ page }: { page: Page }) {
  const { leaderboard, periods, period, role, can } = page
  const chips = periods.length > 1 && (
    <nav aria-label="Ranking of" className="mb-3 flex flex-wrap gap-2">
      {periods.map(({ key, label }) => (
        <Button
          key={key}
          asChild
          variant="outline"
          size="sm"
          className={
            key === period.key ? 'border-primary text-primary' : undefined
          }
        >
          <Link
            to="/clubs/$id"
            params={{ id: page.club.id }}
            search={{ period: key }}
            resetScroll={false}
            aria-current={key === period.key ? 'true' : undefined}
          >
            {label}
          </Link>
        </Button>
      ))}
    </nav>
  )
  if (leaderboard)
    return (
      <Leaderboard clubId={page.club.id} board={leaderboard}>
        {chips}
      </Leaderboard>
    )
  if (!role && !can.manage) {
    return (
      <Section title="Leaderboard">
        <Empty>Members see the ranking and who plays.</Empty>
      </Section>
    )
  }
  return (
    <Section title="Leaderboard">
      {chips}
      <Empty>
        {period.key === 'all'
          ? 'It starts with the first game you finish.'
          : `No finished games in ${period.label} yet.`}
      </Empty>
    </Section>
  )
}

function Leave({ page: { club, role } }: { page: Page }) {
  const viewer = useViewer()
  const { run } = useAction()
  if (!role || !viewer) return null
  return (
    <ConfirmButton
      variant="ghost"
      size="sm"
      className="-ml-3 justify-self-start text-muted-foreground"
      title={`Leave ${club.name}?`}
      description="You keep your results. To come back, you join again."
      confirm="Leave club"
      onConfirm={() =>
        run(() =>
          removeClubMember({ data: { id: club.id, userId: viewer.id } }),
        )
      }
    >
      Leave this club
    </ConfirmButton>
  )
}
