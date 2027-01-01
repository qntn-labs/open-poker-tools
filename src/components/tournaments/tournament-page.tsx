import { Link, getRouteApi, useLocation } from '@tanstack/react-router'
import { Check, Ellipsis, Pencil, Play, Tv, X } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useViewer } from '#/components/layout/app-shell'
import { Avatar } from '#/components/ui/avatar'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { inputClass } from '#/components/ui/field'
import { LocalTime } from '#/components/ui/local-time'
import { CopyLinkButton } from '#/components/ui/copy-link-button'
import { Empty, Section } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import { useClock } from '#/hooks/use-clock'
import { useLive } from '#/hooks/use-live'
import { formatChips, formatMoney, ordinal, plural } from '#/lib/format'
import {
  formatClock,
  nextStartTimes,
  startTimes,
} from '#/lib/tournaments/clock'
import { levelNumber } from '#/lib/tournaments/levels'
import {
  addOrganizer,
  getTournamentPage,
  invite,
  register,
  removeInvitation,
  removeOrganizer,
  unlinkPlayer,
  unregister,
} from '#/lib/tournaments/tournaments.functions'
import type {
  FieldPlayer,
  TournamentPage as Page,
} from '#/lib/tournaments/view.server'
import { cn } from '#/lib/utils'
import { LinkDialog } from './people'
import { seatText, TableMap } from './seating'
import { LevelTable } from './level-table'
import { describeLevels } from './tournament-form'
import { PayoutTable, purchaseText } from './money'
import { StatusBadge } from './tournament-list'

const route = getRouteApi('/_app/tournaments/$id/')

export function TournamentPage() {
  const { id } = route.useParams()
  const loaded = route.useLoaderData()
  const { data: page } = useLive(
    loaded,
    (signal) => getTournamentPage({ data: { id }, signal }),
    loaded.tournament.status === 'running' ? 5000 : 20_000,
  )
  const { tournament, counts, payouts, can } = page
  const live = tournament.status === 'running'
  const winners: string[] = []
  for (const { place, name } of (page.players ?? []).toSorted(
    (a, b) => b.prizeCents - a.prizeCents,
  )) {
    if (!place) continue
    // Players can share a place after a deal: the next one has the next prize.
    let index = place - 1
    while (winners[index] !== undefined) index += 1
    winners[index] = name
  }

  return (
    <div className="grid grid-cols-1 gap-9 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="grid grid-cols-1 gap-9">
        <header>
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground empty:hidden">
            <StatusBadge status={tournament.status} />
            {(tournament.status === 'scheduled' ||
              (live && page.lateRegOpen)) && (
              <span className="text-sm font-medium text-primary">
                {page.full
                  ? 'Full, with a waiting list'
                  : live
                    ? 'Late entry is open'
                    : 'Open to join'}
              </span>
            )}
            {page.series && (
              <Link
                to="/series/$id"
                params={{ id: page.series.id }}
                className="font-medium underline underline-offset-4"
              >
                {page.series.name}
              </Link>
            )}
          </div>
          <h1 className="font-title text-3xl break-words sm:text-4xl">
            {tournament.name}
          </h1>
          <p className="mt-2 text-muted-foreground">
            <LocalTime date={tournament.startsAt} format="full" />
          </p>
          {page.location && (
            <p className="text-muted-foreground">
              {page.location.name}
              {page.location.address
                ? `, ${page.location.address}`
                : page.location.city && `, ${page.location.city}`}
            </p>
          )}
          {tournament.description && (
            <p className="mt-4 max-w-prose whitespace-pre-line">
              {tournament.description}
            </p>
          )}
        </header>

        <div className="grid gap-6 lg:hidden">
          <SidePanel page={page} />
        </div>

        {tournament.status === 'scheduled' && <Planned page={page} />}
        {live && <Live page={page} />}

        <Section
          title={tournament.status === 'finished' ? 'Results' : 'Players'}
          aside={
            tournament.maxPlayers
              ? `${counts.registered} of ${tournament.maxPlayers}`
              : counts.registered
          }
        >
          <Players page={page} />
        </Section>

        {page.players?.some((player) => player.table !== null) &&
          tournament.status !== 'finished' && (
            <Section title="Tables">
              <TableMap players={page.players} />
            </Section>
          )}

        <Section title="The rules">
          <Facts page={page} />
        </Section>

        <Section
          title="Payouts"
          aside={
            page.poolCents > 0 &&
            `${formatMoney(page.poolCents, tournament.currency)} in total`
          }
        >
          {page.deal && (
            <p className="mb-2 text-muted-foreground">
              The last {page.deal.places.length} players made a deal and split
              their prizes {page.deal.byChips ? 'by chips' : 'evenly'}.
            </p>
          )}
          {payouts.length > 0 ? (
            <PayoutTable
              payouts={payouts}
              places={page.deal?.places}
              currency={tournament.currency}
              winners={winners}
            />
          ) : (
            <Empty>
              {tournament.buyInCents > 0
                ? 'Payouts appear here as players buy in.'
                : 'This is a free game.'}
            </Empty>
          )}
        </Section>
      </div>

      <aside className="grid gap-6 max-lg:hidden">
        <SidePanel page={page} />
      </aside>

      {can.manage && (
        <div className="lg:col-start-2 lg:row-start-2">
          <OrganizerPanel page={page} />
        </div>
      )}
    </div>
  )
}

/** What a player came for: the price, the button and where they stand. */
function SidePanel({ page }: { page: Page }) {
  const { tournament, me, can } = page
  const viewer = useViewer()
  const href = useLocation({ select: (location) => location.href })
  const { run, pending } = useAction()
  const id = { id: tournament.id }
  const canLeave = me?.entries === 0 && tournament.status !== 'finished'

  return (
    <>
      <div className="grid gap-4">
        <div className="flex items-center justify-between gap-4">
          <p>
            <span className="font-title block text-2xl">
              {tournament.buyInCents
                ? formatMoney(tournament.buyInCents, tournament.currency)
                : 'Free'}
            </span>
            <span className="text-sm text-muted-foreground">
              {tournament.bountyCents > 0
                ? `Buy-in, with a ${formatMoney(tournament.bountyCents, tournament.currency)} ${tournament.bountyType === 'progressive' ? 'progressive ' : ''}bounty`
                : tournament.buyInCents > 0
                  ? 'Buy-in, paid at the table'
                  : 'No buy-in'}
            </span>
          </p>
          {can.register && (
            <Button
              variant={can.manage ? 'outline' : 'primary'}
              size="lg"
              disabled={pending}
              onClick={() => void run(() => register({ data: id }))}
            >
              {page.full ? 'Join the waiting list' : 'Join this game'}
            </Button>
          )}
          {!viewer && tournament.status !== 'finished' && (
            <Button asChild size="lg">
              <Link to="/sign-in" search={{ redirect: href }}>
                Sign in to join
              </Link>
            </Button>
          )}
        </div>

        {me && (
          <p className="flex items-center gap-2 font-semibold">
            <Check className="size-5 text-primary" />
            {me.status === 'waitlisted'
              ? 'You are on the waiting list'
              : tournament.status === 'finished' && !me.place
                ? 'You did not play'
                : me.place
                  ? `You finished ${ordinal(me.place)}`
                  : me.state === 'playing'
                    ? 'You are in the game'
                    : 'You joined this game'}
          </p>
        )}
        {me?.table && tournament.status !== 'finished' && (
          <p className="font-title rounded-[10px] bg-primary-soft px-4 py-3 text-xl">
            {seatText(me)}
          </p>
        )}

        {me?.place && tournament.status === 'finished' && (
          <ConfirmButton
            variant="ghost"
            size="sm"
            className="justify-self-start text-muted-foreground"
            title="Was this someone else?"
            description="The result stays in the game under your name, as a guest. It no longer counts for your account."
            confirm="It was not me"
            onConfirm={() =>
              run(() => unlinkPlayer({ data: { playerId: me.id } }))
            }
          >
            This was not me
          </ConfirmButton>
        )}

        {page.invited && viewer && (
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() =>
              void run(
                () => removeInvitation({ data: { ...id, userId: viewer.id } }),
                'Invitation declined',
              )
            }
          >
            Decline invitation
          </Button>
        )}
        {canLeave && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() =>
              void run(() => unregister({ data: id }), 'You left the game')
            }
          >
            Leave this game
          </Button>
        )}
      </div>

      {can.manage && (
        <div className="grid grid-cols-2 gap-2">
          <Button asChild size="lg" className="col-span-2">
            <Link to="/tournaments/$id/run" params={id}>
              <Play />
              {tournament.status === 'finished'
                ? 'See the game'
                : 'Run the game'}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/tournaments/$id/edit" params={id}>
              <Pencil /> Edit
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/tv/$code" params={{ code: page.displayCode ?? '' }}>
              <Tv /> TV clock
            </Link>
          </Button>
        </div>
      )}
    </>
  )
}

function Planned({ page: { tournament } }: { page: Page }) {
  const { levels, startsAt, startingStack } = tournament
  return (
    <Section title="Blinds" aside={`${formatChips(startingStack)} chips each`}>
      <LevelTable levels={levels} starts={startTimes(levels, 0, startsAt)} />
    </Section>
  )
}

function Live({ page }: { page: Page }) {
  const { tournament, counts } = page
  const { levels } = tournament
  const reading = useClock(levels, page.clock, page.serverNow)
  const level = levels[reading.level]
  return (
    <>
      <div className="flex items-end justify-between gap-4 border-y border-rule py-4">
        <p>
          <span className="block text-sm text-muted-foreground">
            {level?.kind === 'break'
              ? 'Break'
              : `Level ${levelNumber(levels, reading.level)}`}
            {!reading.running && ', paused'}
          </span>
          <span className="font-title text-2xl">
            {level?.kind === 'blinds'
              ? `${formatChips(level.smallBlind)} / ${formatChips(level.bigBlind)}`
              : 'Back soon'}
          </span>
          <span className="block text-sm text-muted-foreground">
            {counts.playing} players left
          </span>
        </p>
        <p
          role="timer"
          className="font-title text-5xl leading-none tracking-tighter"
        >
          {formatClock(reading.remainingMs)}
        </p>
      </div>
      <Section title="Blinds">
        <LevelTable
          levels={levels}
          current={reading.level}
          starts={nextStartTimes(levels, reading, reading.now)}
        />
      </Section>
    </>
  )
}

function Facts({ page: { tournament, lateRegOpen } }: { page: Page }) {
  const { lateRegLevels, maxReentries } = tournament
  const facts: Array<[string, ReactNode]> = [
    ['Stack', `${formatChips(tournament.startingStack)} chips`],
    ['Pace', describeLevels(tournament.levels)],
    [
      'Late entry',
      lateRegLevels === 0
        ? 'Closes at the start'
        : tournament.status === 'running' && !lateRegOpen
          ? 'Closed'
          : `Until the end of level ${lateRegLevels}`,
    ],
    [
      'Re-entries',
      maxReentries > 0 && lateRegLevels > 0
        ? `Up to ${maxReentries} per player`
        : 'None',
    ],
  ]
  if (tournament.maxRebuys > 0 && lateRegLevels > 0) {
    facts.push([
      'Rebuys',
      `Up to ${tournament.maxRebuys}, ${purchaseText('rebuy', tournament)}`,
    ])
  }
  if (tournament.addOnChips > 0) {
    facts.push(['Add-on', purchaseText('addOn', tournament)])
  }
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-rule py-4 sm:grid-cols-4">
      {facts.map(([term, detail]) => (
        <div key={term}>
          <dt className="text-sm text-muted-foreground">{term}</dt>
          <dd className="font-semibold">{detail}</dd>
        </div>
      ))}
    </dl>
  )
}

function Players({ page }: { page: Page }) {
  const { tournament, can } = page
  const [linking, setLinking] = useState<FieldPlayer | null>(null)
  const finished = tournament.status === 'finished'
  const players = page.players?.filter((player) => !finished || player.place)
  if (!players) {
    return <Empty>Sign in to see who is playing.</Empty>
  }
  if (players.length === 0) {
    return <Empty>Nobody has joined yet.</Empty>
  }
  // Players still in come first, then places from best to worst.
  const rank = (player: (typeof players)[number]) =>
    player.status === 'waitlisted'
      ? 3000
      : player.state === 'absent'
        ? 2000
        : (player.place ?? 0)
  return (
    <>
      <ol className="rows">
        {players
          .toSorted((a, b) => rank(a) - rank(b))
          .map((player) => (
            <li key={player.id} className="flex items-center gap-3 py-2.5">
              <Avatar name={player.name} image={player.image} />
              <span
                className={cn(
                  'min-w-0 flex-1 truncate font-medium',
                  player.state === 'out' && 'text-muted-foreground',
                )}
              >
                {player.name}
                {player.isGuest && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    guest
                  </span>
                )}
                {player.knockouts > 0 && (
                  <span className="ml-2 text-sm text-muted-foreground">
                    {plural(player.knockouts, 'knockout')}
                  </span>
                )}
              </span>
              {player.prizeCents + player.bountyCents > 0 && (
                <span className="font-bold">
                  {formatMoney(
                    player.prizeCents + player.bountyCents,
                    tournament.currency,
                  )}
                </span>
              )}
              <span className="text-right text-muted-foreground">
                {player.status === 'waitlisted'
                  ? 'Waiting'
                  : player.place
                    ? ordinal(player.place)
                    : player.state === 'playing' &&
                        tournament.status === 'running'
                      ? 'Playing'
                      : ''}
              </span>
              {can.manage && (player.isGuest || player.entries > 0) && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="-mr-3"
                  aria-label={`Account of ${player.name}`}
                  onClick={() => setLinking(player)}
                >
                  <Ellipsis />
                </Button>
              )}
            </li>
          ))}
      </ol>
      {linking && (
        <LinkDialog
          id={tournament.id}
          player={linking}
          onClose={() => setLinking(null)}
        />
      )}
    </>
  )
}

function OrganizerPanel({ page }: { page: Page }) {
  const { tournament, invitations, organizers } = page
  const { run, pending } = useAction()
  const id = tournament.id
  return (
    <div className="grid gap-6">
      {tournament.status !== 'finished' && (
        <Section title="Invite players">
          <div className="grid gap-3">
            <CopyLinkButton path={`/tournaments/${id}`} />
            {tournament.visibility === 'private' && (
              <p className="text-sm text-muted-foreground">
                This game is private: the link only works for people you invite
                here.
              </p>
            )}
            <UsernameForm
              label="Invite by username"
              action="Invite"
              disabled={pending}
              onSubmit={(username) =>
                run(
                  () => invite({ data: { id, username } }),
                  `${username} is invited`,
                )
              }
            />
            <PeopleList
              people={invitations.map((person) => ({
                id: person.userId,
                name: person.name,
              }))}
              removeLabel={(name) => `Withdraw the invitation of ${name}`}
              onRemove={(userId) =>
                run(() => removeInvitation({ data: { id, userId } }))
              }
            />
          </div>
        </Section>
      )}
      <Section title="Organizers">
        <div className="grid gap-3">
          <PeopleList
            people={organizers}
            removeLabel={(name) => `Remove ${name} as organizer`}
            onRemove={
              organizers.length > 1
                ? (userId) =>
                    run(() => removeOrganizer({ data: { id, userId } }))
                : undefined
            }
          />
          <UsernameForm
            label="Add an organizer by username"
            action="Add"
            disabled={pending}
            onSubmit={(username) =>
              run(
                () => addOrganizer({ data: { id, username } }),
                `${username} can now run this game`,
              )
            }
          />
        </div>
      </Section>
    </div>
  )
}

export function UsernameForm({
  label,
  action,
  disabled,
  onSubmit,
}: {
  label: string
  action: string
  disabled: boolean
  onSubmit: (value: string) => Promise<unknown>
}) {
  const [value, setValue] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    const text = value.trim()
    if (text && (await onSubmit(text))) setValue('')
  }
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        aria-label={label}
        placeholder={label}
        value={value}
        maxLength={40}
        autoCapitalize="none"
        onChange={(event) => setValue(event.target.value)}
        className={inputClass}
      />
      <Button
        type="submit"
        variant="outline"
        disabled={disabled || !value.trim()}
      >
        {action}
      </Button>
    </form>
  )
}

function PeopleList({
  people,
  removeLabel,
  onRemove,
}: {
  people: Array<{ id: string; name: string }>
  removeLabel: (name: string) => string
  onRemove?: (id: string) => unknown
}) {
  if (people.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-2">
      {people.map((person) => (
        <li
          key={person.id}
          className="flex items-center gap-1 rounded-lg bg-muted py-1 pr-1 pl-3 font-medium"
        >
          <span className="max-w-48 truncate">{person.name}</span>
          {onRemove ? (
            <button
              type="button"
              aria-label={removeLabel(person.name)}
              className="rounded-md p-1.5 hover:bg-danger-soft hover:text-danger"
              onClick={() => void onRemove(person.id)}
            >
              <X className="size-4" />
            </button>
          ) : (
            <span className="w-2" />
          )}
        </li>
      ))}
    </ul>
  )
}
