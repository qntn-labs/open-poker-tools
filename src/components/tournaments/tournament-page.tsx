import { Link, getRouteApi, useLocation } from '@tanstack/react-router'
import {
  Check,
  Ellipsis,
  Pencil,
  Play,
  Trophy,
  Tv,
  Undo2,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useViewer } from '#/components/layout/app-shell'
import { Avatar } from '#/components/ui/avatar'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { inputClass } from '#/components/ui/field'
import { LocalTime } from '#/components/ui/local-time'
import { ShareLinkButton } from '#/components/ui/share-link-button'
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
  declineGame,
  getTournamentPage,
  invite,
  register,
  removeInvitation,
  removeOrganizer,
  restoreTournament,
  unlinkPlayer,
  unregister,
} from '#/lib/tournaments/tournaments.functions'
import type {
  FieldPlayer,
  TournamentPage as Page,
} from '#/lib/tournaments/view.server'
import { cn } from '#/lib/utils'
import { DeleteGameButton } from './edit-pages'
import { LinkDialog } from './people'
import { seatText, TableMap } from './seating'
import { LevelTable } from './level-table'
import { describeLevels } from './tournament-form'
import { levelText, PayoutTable, purchaseText, Totals } from './game-figures'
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
  const { tournament, can } = page
  const { status } = tournament
  const live = status === 'running'
  const finished = status === 'finished'
  const players = <PlayersSection page={page} />

  return (
    <div className="grid grid-cols-1 gap-9 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="grid grid-cols-1 gap-9">
        <header>
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground empty:hidden">
            <StatusBadge status={tournament.status} />
            {tournament.status === 'scheduled' &&
              !page.signUpOpen &&
              tournament.signUpOpensAt && (
                <span className="text-sm font-medium text-primary">
                  Sign-up opens <LocalTime date={tournament.signUpOpensAt} />
                </span>
              )}
            {((tournament.status === 'scheduled' && page.signUpOpen) ||
              (live && page.lateRegOpen)) && (
              <span className="text-sm font-medium text-primary">
                {page.full
                  ? 'Full, with a waiting list'
                  : live
                    ? 'Late entry is open'
                    : 'Open to join'}
              </span>
            )}
            {page.club && (
              <Link
                to="/clubs/$id"
                params={{ id: page.club.id }}
                className="font-medium underline underline-offset-4"
              >
                {[page.club.name, page.club.season].filter(Boolean).join(', ')}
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

        {finished && <Winners page={page} />}

        <div className="grid gap-6 empty:hidden lg:hidden">
          <SidePanel page={page} />
        </div>

        {/* Before: who is coming. During: the clock. After: who won. */}
        {status === 'scheduled' && (
          <>
            {players}
            <Planned page={page} />
          </>
        )}
        {live && (
          <>
            <Live page={page} />
            {players}
          </>
        )}
        {(finished || status === 'canceled') && players}

        {!finished && page.players?.some((player) => player.table !== null) && (
          <Section title="Tables">
            <TableMap players={page.players} />
          </Section>
        )}

        {/* The results say who won what, to everyone who may see names. */}
        {page.payouts.length > 0 && !(finished && page.players) && (
          <Payouts page={page} />
        )}

        <Section title="The rules">
          <Facts page={page} />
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

/** Who won, before anything else. */
function Winners({ page }: { page: Page }) {
  const winners = (page.players ?? []).filter((player) => player.place === 1)
  const [winner] = winners
  if (!winner) return null
  const won = winner.prizeCents + winner.bountyCents
  return (
    <div className="flex items-center gap-4 border-y border-rule py-5">
      <Trophy className="size-8 shrink-0 text-primary" />
      <p className="min-w-0">
        <span className="font-title block text-2xl break-words">
          {new Intl.ListFormat('en').format(winners.map(({ name }) => name))}{' '}
          {winners.length > 1 ? 'share first place' : 'won'}
        </span>
        {won > 0 && (
          <span className="text-muted-foreground">
            {formatMoney(won, page.tournament.currency)}
            {winners.length > 1 && ' each'}
            {winner.bountyCents > 0 &&
              `, with ${formatMoney(winner.bountyCents, page.tournament.currency)} in bounties`}
          </span>
        )}
      </p>
    </div>
  )
}

function standingText({ me, tournament }: Page) {
  if (!me || tournament.status === 'canceled') return null
  if (me.status === 'waitlisted') return 'You are on the waiting list'
  const won = me.prizeCents + me.bountyCents
  if (me.place) {
    return `You finished ${ordinal(me.place)}${won > 0 ? ` and won ${formatMoney(won, tournament.currency)}` : ''}`
  }
  if (tournament.status === 'finished') return 'You did not play'
  return me.state === 'playing' ? 'You are in the game' : 'You joined this game'
}

/** What a player came for: the button, the price and where they stand. */
function SidePanel({ page }: { page: Page }) {
  const { tournament, me, can } = page
  const viewer = useViewer()
  const href = useLocation({ select: (location) => location.href })
  const { run, pending } = useAction()
  const id = { id: tournament.id }
  const finished = tournament.status === 'finished'
  const over = finished || tournament.status === 'canceled'
  const canLeave = me?.entries === 0 && !over
  const canJoin =
    can.register ||
    (!viewer &&
      !over &&
      (tournament.status === 'scheduled' || page.lateRegOpen))
  const standing = standingText(page)

  return (
    <>
      {(standing ||
        (!over && (page.invited || canJoin || canLeave || can.decline))) && (
        <div className="grid gap-4">
          {!over && (
            <div className="flex items-center justify-between gap-4">
              {(tournament.status === 'scheduled' || canJoin) && (
                <Price page={page} />
              )}
              {can.register && (
                <Button
                  variant={can.run ? 'outline' : 'primary'}
                  size="lg"
                  disabled={pending}
                  onClick={() => void run(() => register({ data: id }))}
                >
                  {page.full ? 'Join the waiting list' : 'Join this game'}
                </Button>
              )}
              {!viewer && canJoin && (
                <Button asChild size="lg">
                  <Link to="/sign-in" search={{ redirect: href }}>
                    Sign in to join
                  </Link>
                </Button>
              )}
            </div>
          )}

          {standing && (
            <p className="flex items-center gap-2 font-semibold">
              <Check className="size-5 text-primary" />
              {standing}
            </p>
          )}
          {me?.table && !over && (
            <p className="font-title rounded-[10px] bg-primary-soft px-4 py-3 text-xl">
              {seatText(me)}
            </p>
          )}
          {me?.place && finished && (
            <ConfirmButton
              variant="ghost"
              size="sm"
              className="-ml-3 justify-self-start text-muted-foreground"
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
          {page.declined && !me && !over && (
            <p className="text-muted-foreground">
              You said you can’t make it.
              {can.register && ' Changed your mind? Just join.'}
            </p>
          )}
          {can.decline && !page.declined && (!me || canLeave) && (
            <Button
              variant="outline"
              disabled={pending}
              onClick={() =>
                void run(
                  () => declineGame({ data: id }),
                  'The organizer knows you can’t make it',
                )
              }
            >
              I can’t make it
            </Button>
          )}
          {page.invited && viewer && !over && !can.decline && (
            <Button
              variant="ghost"
              disabled={pending}
              onClick={() =>
                void run(
                  () =>
                    removeInvitation({ data: { ...id, userId: viewer.id } }),
                  'Invitation declined',
                )
              }
            >
              Decline invitation
            </Button>
          )}
          {canLeave && !can.decline && (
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
      )}

      {can.manage && tournament.status === 'canceled' && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            size="lg"
            disabled={pending}
            onClick={() =>
              void run(
                () => restoreTournament({ data: id }),
                'The game is back on. Players are told',
              )
            }
          >
            Bring it back
          </Button>
          <DeleteGameButton size="lg" tournament={tournament} />
        </div>
      )}
      {can.run && tournament.status !== 'canceled' && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            asChild
            size={finished ? 'md' : 'lg'}
            variant={finished ? 'outline' : 'primary'}
            className={cn(!finished && 'col-span-2')}
          >
            <Link to="/tournaments/$id/run" params={id}>
              {finished ? <Undo2 /> : <Play />}
              {finished ? 'Correct results' : 'Run the game'}
            </Link>
          </Button>
          {tournament.status === 'scheduled' && (
            <ShareLinkButton
              path={`/tournaments/${tournament.id}`}
              text={`${tournament.name}, ${formatStart(tournament.startsAt)}. Are you in?`}
            />
          )}
          {tournament.status === 'running' && (
            <Button asChild variant="outline">
              <Link to="/tv/$code" params={{ code: page.displayCode ?? '' }}>
                <Tv /> TV clock
              </Link>
            </Button>
          )}
          {can.manage && (
            <Button asChild variant="outline">
              <Link to="/tournaments/$id/edit" params={id}>
                <Pencil /> Edit
              </Link>
            </Button>
          )}
        </div>
      )}
    </>
  )
}

/** In words for a message, in the time zone of whoever sends it. */
const formatStart = (date: Date) =>
  new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)

function Price({ page: { tournament } }: { page: Page }) {
  const { buyInCents, bountyCents, bountyType, currency } = tournament
  return (
    <p>
      <span className="font-title block text-2xl">
        {buyInCents ? formatMoney(buyInCents, currency) : 'Free'}
      </span>
      <span className="text-sm text-muted-foreground">
        {bountyCents > 0
          ? `Buy-in, with a ${formatMoney(bountyCents, currency)} ${bountyType === 'progressive' ? 'progressive ' : ''}bounty`
          : buyInCents > 0
            ? 'Buy-in, paid at the table'
            : 'No buy-in'}
      </span>
    </p>
  )
}

function PlayersSection({ page }: { page: Page }) {
  const { tournament, counts, deal } = page
  const title = {
    scheduled: 'Who is coming',
    running: 'Players',
    finished: 'Results',
    canceled: 'Who was coming',
  }[tournament.status]
  return (
    <Section
      title={title}
      aside={
        tournament.maxPlayers && tournament.status !== 'finished'
          ? `${counts.registered} of ${tournament.maxPlayers}`
          : counts.registered
      }
    >
      {deal && page.players && <DealNote deal={deal} />}
      <Players page={page} />
      {tournament.status === 'scheduled' && (
        <div className="mt-3 grid gap-1 text-muted-foreground">
          <Names label="Can’t make it" people={page.away} />
          <Names label="No answer yet" people={page.silent} />
        </div>
      )}
    </Section>
  )
}

function Names({ label, people }: { label: string; people: string[] }) {
  if (people.length === 0) return null
  return (
    <p>
      <span className="font-medium text-foreground">{label}: </span>
      {people.join(', ')}
    </p>
  )
}

function DealNote({ deal }: { deal: NonNullable<Page['deal']> }) {
  return (
    <p className="mb-2 text-muted-foreground">
      The last {deal.places.length} players made a deal and split their prizes{' '}
      {deal.byChips ? 'by chips' : 'evenly'}.
    </p>
  )
}

function Payouts({ page }: { page: Page }) {
  const { deal, payouts, poolCents, tournament } = page
  return (
    <Section
      title={tournament.status === 'scheduled' ? 'Payouts so far' : 'Payouts'}
      aside={`${formatMoney(poolCents, tournament.currency)} in total`}
    >
      {deal && <DealNote deal={deal} />}
      <PayoutTable
        payouts={payouts}
        places={deal?.places}
        currency={tournament.currency}
      />
    </Section>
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
  const { levels } = page.tournament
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
            {`Next: ${levelText(levels[reading.level + 1])}`}
          </span>
        </p>
        <p
          role="timer"
          className="font-title text-5xl leading-none tracking-tighter"
        >
          {formatClock(reading.remainingMs)}
        </p>
      </div>
      <Totals page={page} />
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
    return (
      <Empty>Sign in to see who {finished ? 'played' : 'is playing'}.</Empty>
    )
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
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    'block truncate font-medium',
                    player.state === 'out' && 'text-muted-foreground',
                  )}
                >
                  {player.name}
                </span>
                <PlayerNotes player={player} currency={tournament.currency} />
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

function PlayerNotes({
  player,
  currency,
}: {
  player: FieldPlayer
  currency: string
}) {
  const notes = [
    player.isGuest && 'Guest',
    player.knockouts > 0 && plural(player.knockouts, 'knockout'),
    player.bountyCents > 0 &&
      `${formatMoney(player.bountyCents, currency)} in bounties`,
  ].filter(Boolean)
  return (
    notes.length > 0 && (
      <span className="block text-sm text-muted-foreground">
        {notes.join(' · ')}
      </span>
    )
  )
}

function OrganizerPanel({ page }: { page: Page }) {
  const { tournament, invitations, organizers } = page
  const { run, pending } = useAction()
  const id = tournament.id
  return (
    <div className="grid gap-6">
      {page.can.play && (
        <Section title="Invite players">
          <div className="grid gap-3">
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
