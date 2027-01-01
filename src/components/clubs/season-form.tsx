import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { SelectField, TextField } from '#/components/ui/field'
import { updateSeason } from '#/lib/clubs/clubs.functions'
import type { ClubPage } from '#/lib/clubs/clubs.server'
import {
  MAX_TIEBREAKERS,
  parsePlaces,
  POINT_LISTS,
  pointsFor,
  scoringSchema,
  SYSTEMS,
  TIEBREAKERS,
} from '#/lib/clubs/scoring'
import type { Scoring, System, Tiebreaker } from '#/lib/clubs/scoring'
import { ordinal } from '#/lib/format'

const EXAMPLE_PLAYERS = 9

/** The name of a season, and how its games turn into points. */
export function SeasonForm({
  season,
  pending,
  close,
}: {
  season: ClubPage['seasons'][number]
  pending: boolean
  close: (call: () => Promise<unknown>, done?: string) => Promise<void>
}) {
  const { scoring } = season
  const [name, setName] = useState(season.name)
  const [system, setSystem] = useState(scoring.system)
  const [places, setPlaces] = useState(
    (scoring.places.length > 0 ? scoring.places : POINT_LISTS.top6.points).join(
      ', ',
    ),
  )
  const [playing, setPlaying] = useState(String(scoring.playing))
  const [knockout, setKnockout] = useState(String(scoring.knockout))
  const [best, setBest] = useState(String(scoring.best ?? ''))
  const [tiebreakers, setTiebreakers] = useState(scoring.tiebreakers)

  const list = parsePlaces(places)
  const checked = scoringSchema.safeParse({
    system,
    places: system === 'places' ? list : [],
    playing: Number(playing || 0),
    knockout: Number(knockout || 0),
    best: best ? Number(best) : null,
    tiebreakers,
  })
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!checked.success) return
        const data = { id: season.id, name, scoring: checked.data }
        void close(() => updateSeason({ data }))
      }}
    >
      <TextField
        label="Name"
        required
        maxLength={80}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <SelectField
        label="Points"
        value={system}
        onChange={(event) => setSystem(event.target.value as System)}
      >
        {Object.entries(SYSTEMS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      {system === 'places' && (
        <div className="grid gap-2">
          <TextField
            label="Points from the winner down"
            value={places}
            inputMode="text"
            error={
              checked.success
                ? undefined
                : 'Write numbers with commas, such as 10, 7, 5'
            }
            onChange={(event) => setPlaces(event.target.value)}
          />
          <div className="flex gap-2">
            {Object.values(POINT_LISTS).map(({ label, points }) => (
              <Button
                key={label}
                variant="outline"
                size="sm"
                aria-pressed={list?.join() === points.join()}
                onClick={() => setPlaces(points.join(', '))}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 items-end gap-3">
        <TextField
          label="For playing"
          type="number"
          min={0}
          max={10_000}
          value={playing}
          onChange={(event) => setPlaying(event.target.value)}
        />
        <TextField
          label="Per knockout"
          type="number"
          min={0}
          max={10_000}
          value={knockout}
          onChange={(event) => setKnockout(event.target.value)}
        />
      </div>
      {checked.success && <Example scoring={checked.data} />}
      <TextField
        label="Best results that count"
        hint="Leave empty to count every game. With a limit, missing an evening does not cost the title."
        type="number"
        min={1}
        max={500}
        value={best}
        onChange={(event) => setBest(event.target.value)}
      />
      <Tiebreakers chosen={tiebreakers} onChange={setTiebreakers} />
      <Button type="submit" disabled={pending || !name.trim()}>
        Save season
      </Button>
    </form>
  )
}

function Example({ scoring }: { scoring: Scoring }) {
  const give = (place: number) =>
    pointsFor(scoring, { place, players: EXAMPLE_PLAYERS, knockouts: 0 })
  return (
    <p className="text-sm text-muted-foreground">
      With {EXAMPLE_PLAYERS} players:{' '}
      {[1, 2, 3, EXAMPLE_PLAYERS]
        .map((place) => `${ordinal(place)} ${give(place)}`)
        .join(', ')}
      {scoring.knockout > 0 && ', and knockouts on top'}.
    </p>
  )
}

function Tiebreakers({
  chosen,
  onChange,
}: {
  chosen: Tiebreaker[]
  onChange: (chosen: Tiebreaker[]) => void
}) {
  // One empty choice follows the last one that is set.
  const shown = Math.min(chosen.length + 1, MAX_TIEBREAKERS)
  return Array.from({ length: shown }, (_, index) => (
    <SelectField
      key={index}
      label={index === 0 ? 'With equal points' : 'And then'}
      value={chosen[index] ?? ''}
      onChange={(event) => {
        const value = event.target.value as Tiebreaker | ''
        onChange(
          value
            ? [...chosen.slice(0, index), value, ...chosen.slice(index + 1)]
            : chosen.slice(0, index),
        )
      }}
    >
      <option value="">They share the place</option>
      {Object.entries(TIEBREAKERS)
        .filter(
          ([value]) =>
            value === chosen[index] || !chosen.includes(value as Tiebreaker),
        )
        .map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
    </SelectField>
  ))
}
