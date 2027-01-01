import { Link, getRouteApi, useRouter } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { PageHeader } from '#/components/layout/app-shell'
import { signed } from '#/components/results/money-chart'
import { AddPlayer } from '#/components/tournaments/people'
import { Avatar } from '#/components/ui/avatar'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { Dialog } from '#/components/ui/dialog'
import { TextField } from '#/components/ui/field'
import { LocalTime } from '#/components/ui/local-time'
import { Empty, Section } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import { useLive } from '#/hooks/use-live'
import {
  addCashPlayer,
  deleteCashGame,
  endCashGame,
  getCashGame,
  getCashPeople,
  moveCash,
  removeCashPlayer,
  undoCashMove,
} from '#/lib/cash/cash.functions'
import type { MoveKind } from '#/lib/cash/cash'
import type { CashGamePage as Page } from '#/lib/cash/cash.server'
import { currencySymbol, formatMoney, parseMoney, plural } from '#/lib/format'
import { CashForm } from './cash-form'

const route = getRouteApi('/_app/cash/$id')
type Player = Page['players'][number]

export function CashPage() {
  const { id } = route.useParams()
  const loaded = route.useLoaderData()
  const { data: page, offline } = useLive(
    loaded,
    (signal) => getCashGame({ data: { id }, signal }),
    5000,
  )
  const { game, club, can, players, totals } = page
  const [chosen, setChosen] = useState<string | null>(null)
  const open = can.run && !game.endedAt
  const player = players.find((one) => one.id === chosen)
  return (
    <>
      <PageHeader
        title={game.name}
        intro={
          <p>
            <Link
              to="/clubs/$id"
              params={{ id: club.id }}
              className="underline underline-offset-4"
            >
              {club.name}
            </Link>
            {game.stakes && ` · ${game.stakes}`} ·{' '}
            <LocalTime date={game.startsAt} />
          </p>
        }
      >
        {can.run && <Settings page={page} />}
      </PageHeader>
      <div className="grid max-w-2xl grid-cols-1 gap-9">
        {offline && (
          <output className="font-medium text-danger">
            No connection. This may be out of date.
          </output>
        )}
        <dl className="grid grid-cols-3 gap-4 border-y border-rule py-4">
          {[
            ['Bought in', formatMoney(totals.inCents, game.currency)],
            ['On the table', formatMoney(totals.tableCents, game.currency)],
            ['Playing', totals.playing],
          ].map(([term, value]) => (
            <div key={term}>
              <dt className="text-sm text-muted-foreground">{term}</dt>
              <dd className="font-title text-2xl">{value}</dd>
            </div>
          ))}
        </dl>
        <Section title="Players" aside={players.length || undefined}>
          {players.length > 0 ? (
            <ul className="rows">
              {players.map((row) => (
                <PlayerRow
                  key={row.id}
                  player={row}
                  game={game}
                  open={open}
                  onChange={() => setChosen(row.id)}
                />
              ))}
            </ul>
          ) : (
            <Empty>Nobody is here yet.</Empty>
          )}
          {open && (
            <div className="mt-4">
              <AddPlayer
                id={id}
                players={players}
                load={getCashPeople}
                onAdd={(person) => addCashPlayer({ data: { id, ...person } })}
              />
            </div>
          )}
        </Section>
        <Settle page={page} />
      </div>
      {player && open && (
        <PlayerDialog
          player={player}
          game={game}
          onClose={() => setChosen(null)}
        />
      )}
    </>
  )
}

function PlayerRow({
  player,
  game: { currency, buyInCents },
  open,
  onChange,
}: {
  player: Player
  game: Page['game']
  open: boolean
  onChange: () => void
}) {
  const { run, pending } = useAction()
  const money = (cents: number) => formatMoney(cents, currency)
  const { state, inCents, outCents, netCents, name } = player
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Avatar name={name} image={player.image} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{name}</span>
        <span className="block text-sm text-muted-foreground">
          {state === 'waiting'
            ? 'Did not buy in'
            : [`In ${money(inCents)}`, outCents > 0 && `out ${money(outCents)}`]
                .filter(Boolean)
                .join(' · ')}
        </span>
      </span>
      {state === 'left' && (
        <span className="font-semibold">{signed(netCents, currency)}</span>
      )}
      {open && state !== 'left' && buyInCents > 0 && (
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          aria-label={`${name} buys in for ${money(buyInCents)}`}
          onClick={() =>
            void run(() =>
              moveCash({
                data: {
                  playerId: player.id,
                  kind: 'buyIn',
                  cents: buyInCents,
                },
              }),
            )
          }
        >
          +{money(buyInCents)}
        </Button>
      )}
      {open && (
        <Button
          variant={state === 'playing' ? 'outline' : 'ghost'}
          size="sm"
          aria-label={
            state === 'playing' ? `Cash out ${name}` : `Change ${name}`
          }
          onClick={onChange}
        >
          {state === 'playing' ? 'Cash out' : 'Change'}
        </Button>
      )}
    </li>
  )
}

function PlayerDialog({
  player,
  game,
  onClose,
}: {
  player: Player
  game: Page['game']
  onClose: () => void
}) {
  const { run, pending } = useAction()
  const { currency } = game
  const move = (kind: MoveKind) => async (cents: number) => {
    const data = { playerId: player.id, kind, cents }
    if (await run(() => moveCash({ data }))) onClose()
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={player.name}
    >
      <div className="grid gap-5">
        {player.state === 'playing' && (
          <AmountForm
            label="Chips they leave with"
            hint="Counted in money. 0 when they lost everything."
            action="Cash out"
            currency={currency}
            pending={pending}
            primary
            onSubmit={move('cashOut')}
          />
        )}
        <AmountForm
          label="Another buy-in"
          action="Buy in"
          currency={currency}
          pending={pending}
          primary={player.state !== 'playing'}
          onSubmit={move('buyIn')}
        />
        {player.moves.length > 0 ? (
          <ul className="rows">
            {player.moves.map((row) => (
              <li key={row.id} className="flex items-center gap-3 py-1.5">
                <span className="min-w-0 flex-1">
                  {row.kind === 'buyIn' ? 'Buy-in' : 'Cash-out'}{' '}
                  <span className="text-sm text-muted-foreground">
                    <LocalTime date={row.at} format="time" />
                  </span>
                </span>
                <span className="font-semibold">
                  {formatMoney(row.cents, currency)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  aria-label={`Undo ${row.kind === 'buyIn' ? 'buy-in' : 'cash-out'} of ${formatMoney(row.cents, currency)}`}
                  onClick={() =>
                    void run(() =>
                      undoCashMove({
                        data: { playerId: player.id, moveId: row.id },
                      }),
                    )
                  }
                >
                  Undo
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <Button
            variant="outline"
            className="text-danger"
            disabled={pending}
            onClick={async () => {
              const data = { playerId: player.id }
              if (await run(() => removeCashPlayer({ data }))) onClose()
            }}
          >
            Remove from the game
          </Button>
        )}
      </div>
    </Dialog>
  )
}

function AmountForm({
  label,
  hint,
  action,
  currency,
  pending,
  primary,
  onSubmit,
}: {
  label: string
  hint?: string
  action: string
  currency: string
  pending: boolean
  primary: boolean
  onSubmit: (cents: number) => unknown
}) {
  const [text, setText] = useState('')
  const cents = parseMoney(text)
  const wrong = text.trim() !== '' && cents === null
  function submit(event: FormEvent) {
    event.preventDefault()
    if (cents !== null) void onSubmit(cents)
  }
  return (
    <form onSubmit={submit} className="grid gap-2">
      <TextField
        label={label}
        hint={hint}
        error={wrong ? 'Enter an amount, such as 20 or 12.50' : undefined}
        prefix={currencySymbol(currency)}
        inputMode="decimal"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Button
        type="submit"
        variant={primary ? 'primary' : 'outline'}
        disabled={pending || cents === null}
      >
        {action}
      </Button>
    </form>
  )
}

/** The end of the evening: does it add up, and who pays whom. */
function Settle({
  page: { game, can, players, totals, transfers },
}: {
  page: Page
}) {
  const { run, pending } = useAction()
  const money = (cents: number) => formatMoney(Math.abs(cents), game.currency)
  const nameOf = (id: string) =>
    players.find((player) => player.id === id)?.name ?? 'Player'
  if (totals.inCents === 0) return null
  const counted = totals.playing === 0
  const fits = counted && totals.tableCents === 0
  const end = (ended: boolean) =>
    run(() => endCashGame({ data: { id: game.id, ended } }))
  return (
    <Section title="Settle up">
      {!counted && (
        <Empty>
          Cash out {plural(totals.playing, 'player')} to see who pays whom.
        </Empty>
      )}
      {counted && !fits && (
        <output className="panel block p-4 font-medium text-danger">
          {totals.tableCents > 0
            ? `${money(totals.tableCents)} is missing: less was cashed out than bought in.`
            : `${money(totals.tableCents)} too much was cashed out.`}{' '}
          Count again, and correct an amount.
        </output>
      )}
      {fits && (
        <>
          {transfers.length > 0 ? (
            <ul className="rows">
              {transfers.map(({ from, to, cents }) => (
                <li
                  key={`${from}-${to}`}
                  className="flex items-center gap-2 py-3"
                >
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 font-medium">
                    {nameOf(from)}
                    <ArrowRight
                      aria-label="pays"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                    {nameOf(to)}
                  </span>
                  <span className="font-semibold">{money(cents)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Everyone is even. Nobody owes anything.</Empty>
          )}
          <p className="mt-3 text-sm text-muted-foreground">
            This is when chips were handed out without paying. If everyone paid
            at the table, pay each cash-out from that money.
          </p>
        </>
      )}
      {can.run && (fits || game.endedAt) && (
        <Button
          size="lg"
          className="mt-4"
          variant={game.endedAt ? 'outline' : 'primary'}
          disabled={pending}
          onClick={() => void end(!game.endedAt)}
        >
          {game.endedAt ? 'Open again to correct' : 'End the game'}
        </Button>
      )}
    </Section>
  )
}

function Settings({ page: { game, club, can } }: { page: Page }) {
  const [editing, setEditing] = useState(false)
  const router = useRouter()
  const { run } = useAction()
  return (
    <>
      <Button variant="outline" onClick={() => setEditing(true)}>
        Edit
      </Button>
      {can.manage && (
        <ConfirmButton
          variant="ghost"
          className="text-danger"
          title={`Delete ${game.name}?`}
          description="Every buy-in and cash-out in it is gone, also from the results of the players."
          confirm="Delete game"
          onConfirm={() =>
            run(async () => {
              await deleteCashGame({ data: { id: game.id } })
              await router.navigate({
                to: '/clubs/$id',
                params: { id: club.id },
              })
            })
          }
        >
          Delete
        </ConfirmButton>
      )}
      {editing && (
        <CashForm
          target={{ id: game.id }}
          initial={game}
          startsAt={game.startsAt}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  )
}
