import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Avatar } from '#/components/ui/avatar'
import { Button } from '#/components/ui/button'
import { Dialog } from '#/components/ui/dialog'
import { inputClass, TextField } from '#/components/ui/field'
import { LocalTime } from '#/components/ui/local-time'
import { useAction } from '#/hooks/use-action'
import { usernameKey } from '#/lib/auth/schemas'
import { plural } from '#/lib/format'
import type { KnownPerson } from '#/lib/tournaments/people.server'
import {
  addGuest,
  addKnownPlayer,
  getGuestGames,
  getKnownPeople,
  linkGuest,
  unlinkPlayer,
} from '#/lib/tournaments/tournaments.functions'
import type { FieldPlayer } from '#/lib/tournaments/view.server'

type LoadPeople = (input: { data: { id: string } }) => Promise<KnownPerson[]>

/** People the organizer played with before. Without them, typing still works. */
function useKnownPeople(id: string, load: LoadPeople) {
  const [people, setPeople] = useState<KnownPerson[]>([])
  useEffect(() => {
    let current = true
    load({ data: { id } }).then(
      (found) => current && setPeople(found),
      () => {},
    )
    return () => {
      current = false
    }
  }, [id, load])
  return people
}

function Suggestions({
  people,
  text,
  action,
  disabled,
  onPick,
}: {
  people: KnownPerson[]
  text: string
  action: (name: string) => string
  disabled: boolean
  onPick: (person: KnownPerson) => void
}) {
  const key = usernameKey(text)
  const found = people
    .filter((person) => usernameKey(person.name).includes(key))
    .slice(0, 8)
  if (found.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-2">
      {found.map((person) => (
        <li key={person.userId ?? person.name} className="min-w-0">
          <Button
            type="button"
            variant="outline"
            className="max-w-full px-3"
            aria-label={action(person.name)}
            disabled={disabled}
            onClick={() => onPick(person)}
          >
            {person.userId && (
              <Avatar
                name={person.name}
                image={person.image}
                className="size-7"
              />
            )}
            <span className="truncate">{person.name}</span>
          </Button>
        </li>
      ))}
    </ul>
  )
}

/** Adds someone on the spot: a face from an earlier game, or a new name. */
export function AddPlayer({
  id,
  players,
  load = getKnownPeople,
  onAdd = (person) =>
    person.userId
      ? addKnownPlayer({ data: { id, userId: person.userId } })
      : addGuest({ data: { id, name: person.name } }),
}: {
  id: string
  players: Array<{ name: string }>
  load?: LoadPeople
  onAdd?: (person: { userId: string | null; name: string }) => Promise<unknown>
}) {
  const [value, setValue] = useState('')
  const { run, pending } = useAction()
  const known = useKnownPeople(id, load)
  const here = new Set(players.map((player) => usernameKey(player.name)))
  const others = known.filter((person) => !here.has(usernameKey(person.name)))
  const name = value.trim()
  const key = usernameKey(name)
  const match = others.find(
    (person) => person.userId && usernameKey(person.name) === key,
  )

  async function add({
    userId,
    name: called,
  }: Pick<KnownPerson, 'userId' | 'name'>) {
    const done = await run(() => onAdd({ userId, name: called }))
    if (done) setValue('')
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    if (name) void add(match ?? { userId: null, name })
  }
  return (
    <div className="grid gap-3">
      <form onSubmit={submit} className="flex gap-2">
        <input
          aria-label="Add a player by name"
          placeholder="Add a player by name"
          value={value}
          maxLength={40}
          autoComplete="off"
          aria-describedby="add-player-note"
          onChange={(event) => setValue(event.target.value)}
          className={inputClass}
        />
        <Button
          type="submit"
          variant="outline"
          disabled={pending || !name || here.has(key)}
        >
          Add
        </Button>
      </form>
      <output
        id="add-player-note"
        className="text-sm text-muted-foreground empty:hidden"
      >
        {here.has(key)
          ? `${name} is already in this game. For someone else, add a letter.`
          : match
            ? `${match.name} is added with their account. For someone else, add a letter.`
            : ''}
      </output>
      <Suggestions
        people={others}
        text={value}
        action={(person) => `Add ${person}`}
        disabled={pending}
        onPick={(person) => void add(person)}
      />
    </div>
  )
}

/** Someone who joined with an account and was also typed in as a guest. */
export function Doubles({ players }: { players: FieldPlayer[] }) {
  const { run, pending } = useAction()
  return players.flatMap((guest) => {
    const double =
      guest.isGuest &&
      players.find(
        (player) =>
          !player.isGuest &&
          player.entries === 0 &&
          usernameKey(player.name) === usernameKey(guest.name),
      )
    if (!double) return []
    return (
      <div key={guest.id} className="panel grid gap-3 p-4">
        <p>
          <span className="font-semibold">{double.name} is here twice:</span>{' '}
          with an account, and as a guest you added.
        </p>
        <Button
          variant="outline"
          disabled={pending}
          onClick={() =>
            void run(
              () =>
                linkGuest({
                  data: {
                    playerId: guest.id,
                    username: double.name,
                    others: [],
                  },
                }),
              `${double.name} is in the game once`,
            )
          }
        >
          It is the same person
        </Button>
      </div>
    )
  })
}

/** Gives a guest's results to an account, or takes them back. */
export function LinkDialog({
  id,
  player,
  onClose,
}: {
  id: string
  player: FieldPlayer
  onClose: () => void
}) {
  const { run, pending } = useAction()
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={player.name}
      description={
        player.isGuest
          ? 'Plays as a guest. Link them to their account and their places, knockouts and winnings go with it.'
          : 'Plays with an account. If that is the wrong person, turn them back into a guest. They keep their place in this game.'
      }
    >
      {player.isGuest ? (
        <LinkForm id={id} player={player} onDone={onClose} />
      ) : (
        <Button
          variant="outline"
          className="w-full"
          disabled={pending}
          onClick={async () => {
            const done = await run(
              () => unlinkPlayer({ data: { playerId: player.id } }),
              `${player.name} is a guest again`,
            )
            if (done) onClose()
          }}
        >
          Turn back into a guest
        </Button>
      )}
    </Dialog>
  )
}

function LinkForm({
  id,
  player,
  onDone,
}: {
  id: string
  player: FieldPlayer
  onDone: () => void
}) {
  const [username, setUsername] = useState('')
  const [everywhere, setEverywhere] = useState(true)
  const [games, setGames] = useState<Awaited<ReturnType<typeof getGuestGames>>>(
    [],
  )
  const { run, pending } = useAction()
  const known = useKnownPeople(id, getKnownPeople).filter(
    (person) => person.userId,
  )
  useEffect(() => {
    let current = true
    getGuestGames({ data: { playerId: player.id } }).then(
      (found) => current && setGames(found),
      () => {},
    )
    return () => {
      current = false
    }
  }, [player.id])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await run(
      () =>
        linkGuest({
          data: {
            playerId: player.id,
            username,
            others: everywhere ? games.map((game) => game.playerId) : [],
          },
        }),
      `${player.name} is linked to ${username.trim()}`,
    )
    if (done) onDone()
  }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <TextField
        label="Username of their account"
        value={username}
        maxLength={32}
        autoCapitalize="none"
        autoComplete="off"
        onChange={(event) => setUsername(event.target.value)}
      />
      <Suggestions
        people={known}
        text={username}
        action={(name) => `Choose ${name}`}
        disabled={pending}
        onPick={(person) => setUsername(person.name)}
      />
      {games.length > 0 && (
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 size-5 shrink-0 accent-primary"
            checked={everywhere}
            onChange={(event) => setEverywhere(event.target.checked)}
          />
          <span>
            Also in {plural(games.length, 'other game')} with a guest called{' '}
            {player.name}
            <span className="mt-1 block text-sm text-muted-foreground">
              {games.slice(0, 4).map((game) => (
                <span key={game.playerId} className="block">
                  {game.game}, <LocalTime date={game.startsAt} />
                </span>
              ))}
              {games.length > 4 && `and ${games.length - 4} more`}
            </span>
          </span>
        </label>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={pending || username.trim().length === 0}
      >
        Link to this account
      </Button>
    </form>
  )
}
