import { SeasonForm } from './season-form'
import { useEffect, useState } from 'react'
import { UsernameForm } from '#/components/tournaments/tournament-page'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { Dialog } from '#/components/ui/dialog'
import { SelectField } from '#/components/ui/field'
import { Section } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import {
  createSeason,
  deleteSeason,
  endSeason,
  getManagedClubs,
  moveSeason,
} from '#/lib/clubs/clubs.functions'
import type { ClubPage } from '#/lib/clubs/clubs.server'

type Season = ClubPage['seasons'][number]

export function Seasons({ page: { club, can, seasons } }: { page: ClubPage }) {
  const { run, pending } = useAction()
  const [chosen, setChosen] = useState<Season | null>(null)
  if (!can.manage) return null
  return (
    <Section title="Seasons" aside={seasons.length || undefined}>
      <div className="grid gap-3">
        {seasons.length === 0 && (
          <p className="text-muted-foreground">
            A season has its own ranking. New games go into the newest one.
          </p>
        )}
        {seasons.length > 0 && (
          <ul className="rows">
            {seasons.map((season) => (
              <li key={season.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1 truncate font-medium">
                  {season.name}
                  {season.endedAt && (
                    <span className="font-normal text-muted-foreground">
                      {' '}
                      (ended)
                    </span>
                  )}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Change ${season.name}`}
                  onClick={() => setChosen(season)}
                >
                  Change
                </Button>
              </li>
            ))}
          </ul>
        )}
        <UsernameForm
          label="Name of a new season"
          action="Add"
          disabled={pending}
          onSubmit={(name) =>
            run(() => createSeason({ data: { clubId: club.id, name } }))
          }
        />
      </div>
      {chosen && (
        <SeasonDialog
          clubId={club.id}
          season={chosen}
          onClose={() => setChosen(null)}
        />
      )}
    </Section>
  )
}

function SeasonDialog({
  clubId,
  season,
  onClose,
}: {
  clubId: string
  season: Season
  onClose: () => void
}) {
  const { run, pending } = useAction()
  const ended = season.endedAt !== null
  const close = async (call: () => Promise<unknown>, done?: string) => {
    if (await run(call, done)) onClose()
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={season.name}
    >
      <div className="grid gap-5">
        <SeasonForm season={season} pending={pending} close={close} />
        <div className="grid gap-2 border-t border-rule pt-4">
          <Button
            variant="outline"
            disabled={pending}
            onClick={() =>
              void close(
                () => endSeason({ data: { id: season.id, ended: !ended } }),
                ended ? `${season.name} goes on` : `${season.name} is over`,
              )
            }
          >
            {ended ? 'Continue this season' : 'End this season'}
          </Button>
          <p className="text-sm text-muted-foreground">
            {ended
              ? 'New games can count for it again, and it has no champion until you end it.'
              : 'Whoever is first becomes the champion. You can undo this.'}
          </p>
        </div>
        <MoveSeason clubId={clubId} season={season} close={close} />
        <ConfirmButton
          variant="ghost"
          size="sm"
          className="justify-self-start text-danger"
          disabled={pending}
          title={`Delete ${season.name}?`}
          description="Its games stay in the club and keep their results. Only this ranking is gone."
          confirm="Delete season"
          onConfirm={() =>
            close(() => deleteSeason({ data: { id: season.id } }))
          }
        >
          Delete season
        </ConfirmButton>
      </div>
    </Dialog>
  )
}

function MoveSeason({
  clubId,
  season,
  close,
}: {
  clubId: string
  season: Season
  close: (call: () => Promise<unknown>, done?: string) => Promise<void>
}) {
  const [clubs, setClubs] = useState<Array<{ id: string; name: string }>>([])
  const [to, setTo] = useState('')
  useEffect(() => {
    // Moving is rare: without an answer it is just not offered.
    getManagedClubs().then(setClubs, () => undefined)
  }, [])
  const others = clubs.filter((club) => club.id !== clubId)
  if (others.length === 0) return null
  return (
    <div className="grid gap-3 border-t border-rule pt-4">
      <SelectField
        label="Move to another club"
        hint="Its games and the members of this club go along."
        value={to}
        onChange={(event) => setTo(event.target.value)}
      >
        <option value="">Choose a club</option>
        {others.map((club) => (
          <option key={club.id} value={club.id}>
            {club.name}
          </option>
        ))}
      </SelectField>
      {to && (
        <Button
          variant="outline"
          onClick={() =>
            void close(
              () => moveSeason({ data: { id: season.id, toClubId: to } }),
              `${season.name} moved`,
            )
          }
        >
          Move season
        </Button>
      )}
    </div>
  )
}
