import type { FormEvent } from 'react'
import { Button } from '#/components/ui/button'
import { TextField } from '#/components/ui/field'
import { useAction } from '#/hooks/use-action'
import { saveLocation } from '#/lib/library/library.functions'
import type { getLocations } from '#/lib/library/library.functions'
import { formText } from '#/lib/utils'

export type Place = Awaited<ReturnType<typeof getLocations>>[number]

/** Saves a place, new or changed. `onDone` gets nothing when it is cancelled. */
export function PlaceForm({
  place,
  onDone,
}: {
  place: Place | null
  onDone: (saved?: { id: string }) => void
}) {
  const { run, pending } = useAction()
  async function submit(event: FormEvent<HTMLFormElement>) {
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
    if (saved) onDone(saved.result)
  }
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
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
        <Button variant="ghost" onClick={() => onDone()}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
