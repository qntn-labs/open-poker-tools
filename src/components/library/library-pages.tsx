import { getRouteApi } from '@tanstack/react-router'
import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { LevelEditor } from '#/components/tournaments/level-editor'
import { BlindCalculator } from '#/components/tournaments/blind-calculator'
import { describeLevels } from '#/components/tournaments/tournament-form'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { TextField } from '#/components/ui/field'
import { Empty } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import type { getLocations } from '#/lib/library/library.functions'
import {
  deleteLocation,
  deleteStructure,
  saveLocation,
  saveStructure,
} from '#/lib/library/library.functions'
import { PRESETS } from '#/lib/tournaments/levels'
import type { Level } from '#/lib/tournaments/levels'
import { formText } from '#/lib/utils'

const placesRoute = getRouteApi('/_app/account/places')
const structuresRoute = getRouteApi('/_app/account/structures')

function SavedRow({
  name,
  detail,
  onEdit,
  onDelete,
  deleteNote,
}: {
  name: string
  detail: string
  onEdit: () => void
  onDelete: () => unknown
  deleteNote: string
}) {
  return (
    <li className="flex items-center gap-2 py-3">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-semibold">{name}</span>
        <span className="block truncate text-muted-foreground">{detail}</span>
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Edit ${name}`}
        onClick={onEdit}
      >
        <Pencil />
      </Button>
      <ConfirmButton
        variant="ghost"
        size="sm"
        aria-label={`Delete ${name}`}
        title={`Delete ${name}?`}
        description={deleteNote}
        confirm="Delete"
        onConfirm={onDelete}
      >
        Delete
      </ConfirmButton>
    </li>
  )
}

type Place = Awaited<ReturnType<typeof getLocations>>[number]

export function PlacesPage() {
  const places = placesRoute.useLoaderData()
  const [editing, setEditing] = useState<Place | 'new' | null>(null)
  const { run, pending } = useAction()

  if (editing) {
    const place = editing === 'new' ? null : editing
    const submit = async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const text = (name: string) => formText(data, name)
      const saved = await run(() =>
        saveLocation({
          data: {
            id: place?.id ?? null,
            name: text('name'),
            address: text('address'),
            city: text('city'),
            postcode: text('postcode'),
          },
        }),
      )
      if (saved) setEditing(null)
    }
    return (
      <form onSubmit={submit} className="grid max-w-xl gap-4 sm:grid-cols-2">
        <TextField
          name="name"
          label="Name"
          placeholder="My place"
          required
          defaultValue={place?.name}
          className="sm:col-span-2"
        />
        <TextField
          name="address"
          label="Address"
          hint="Only shown to people who joined, or whom you invited."
          required
          defaultValue={place?.address}
          className="sm:col-span-2"
        />
        <TextField
          name="postcode"
          label="Postcode"
          defaultValue={place?.postcode ?? ''}
        />
        <TextField name="city" label="City" defaultValue={place?.city ?? ''} />
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" disabled={pending}>
            Save place
          </Button>
          <Button variant="ghost" onClick={() => setEditing(null)}>
            Cancel
          </Button>
        </div>
      </form>
    )
  }

  return (
    <div className="grid max-w-2xl gap-4">
      {places.length > 0 ? (
        <ul className="rows">
          {places.map((place) => (
            <SavedRow
              key={place.id}
              name={place.name}
              detail={[place.address, place.postcode, place.city]
                .filter(Boolean)
                .join(', ')}
              deleteNote="Games held there keep running, without a place."
              onEdit={() => setEditing(place)}
              onDelete={() =>
                run(() => deleteLocation({ data: { id: place.id } }))
              }
            />
          ))}
        </ul>
      ) : (
        <Empty>
          Save the places you play at, and choose them when you create a game.
        </Empty>
      )}
      <Button className="w-fit" onClick={() => setEditing('new')}>
        <Plus /> Add a place
      </Button>
    </div>
  )
}

type Draft = { id: string | null; name: string; levels: Level[] }

export function StructuresPage() {
  const structures = structuresRoute.useLoaderData()
  const [draft, setDraft] = useState<Draft | null>(null)
  const { run, pending } = useAction()

  if (draft) {
    return (
      <form
        className="grid max-w-xl gap-5"
        onSubmit={async (event) => {
          event.preventDefault()
          if (await run(() => saveStructure({ data: draft }))) setDraft(null)
        }}
      >
        <TextField
          label="Name"
          required
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
        <BlindCalculator onUse={(levels) => setDraft({ ...draft, levels })} />
        <LevelEditor
          levels={draft.levels}
          onChange={(levels) => setDraft({ ...draft, levels })}
        />
        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>
            Save structure
          </Button>
          <Button variant="ghost" onClick={() => setDraft(null)}>
            Cancel
          </Button>
        </div>
      </form>
    )
  }

  return (
    <div className="grid max-w-2xl gap-4">
      {structures.length > 0 ? (
        <ul className="rows">
          {structures.map((structure) => (
            <SavedRow
              key={structure.id}
              name={structure.name}
              detail={describeLevels(structure.levels)}
              deleteNote="Games that use it keep their own copy."
              onEdit={() => setDraft(structure)}
              onDelete={() =>
                run(() => deleteStructure({ data: { id: structure.id } }))
              }
            />
          ))}
        </ul>
      ) : (
        <Empty>
          Standard, Turbo and Deep stack are always there. Save your own blinds
          here to reuse them.
        </Empty>
      )}
      <Button
        className="w-fit"
        onClick={() =>
          setDraft({ id: null, name: '', levels: PRESETS[0].levels })
        }
      >
        <Plus /> Add a structure
      </Button>
    </div>
  )
}
