import { Link, getRouteApi, useRouter } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import type { FormEvent } from 'react'
import { PageHeader } from '#/components/layout/app-shell'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { SelectField, TextAreaField, TextField } from '#/components/ui/field'
import { Empty } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import { deleteClub, saveClub } from '#/lib/clubs/clubs.functions'
import type { ClubVisibility } from '#/lib/clubs/roles'
import { formText } from '#/lib/utils'
import { ROLE_LABELS } from './members'

const listRoute = getRouteApi('/_app/clubs/')
const newRoute = getRouteApi('/_app/clubs/new')
const editRoute = getRouteApi('/_app/clubs/$id/edit')

const VISIBILITY_LABELS: Record<ClubVisibility, string> = {
  unlisted: 'Anyone with the link',
  private: 'Private, only members and people with an invite link',
}

export function ClubListPage() {
  const mine = listRoute.useLoaderData()
  return (
    <>
      <PageHeader
        title="Clubs"
        intro="The people you play with: their games, seasons and rankings in one place."
      >
        <Button asChild>
          <Link to="/clubs/new">
            <Plus /> New club
          </Link>
        </Button>
      </PageHeader>
      {mine.length > 0 ? (
        <ul className="rows">
          {mine.map((row) => (
            <li key={row.id}>
              <Link
                to="/clubs/$id"
                params={{ id: row.id }}
                className="-mx-3 flex items-baseline justify-between gap-4 rounded-[10px] px-3 py-3.5 hover:bg-muted"
              >
                <span className="min-w-0">
                  <span className="block truncate text-lg font-semibold">
                    {row.name}
                  </span>
                  {row.description && (
                    <span className="line-clamp-1 text-muted-foreground">
                      {row.description}
                    </span>
                  )}
                </span>
                {row.role !== 'member' && (
                  <span className="shrink-0 text-muted-foreground">
                    {ROLE_LABELS[row.role]}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>
          You are not in a club yet. Create one, or ask a friend for the link to
          theirs.
        </Empty>
      )}
    </>
  )
}

type ClubInitial = {
  name: string
  description: string | null
  visibility: ClubVisibility
  approval: boolean
  locationId: string | null
  discordWebhookUrl: string | null
}

function ClubForm({
  id,
  initial,
  locations,
}: {
  id: string | null
  initial: ClubInitial
  locations: Array<{ id: string; name: string }>
}) {
  const router = useRouter()
  const { run, pending } = useAction()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const text = (name: string) => formText(data, name)
    void run(async () => {
      const saved = await saveClub({
        data: {
          id,
          name: text('name'),
          description: text('description'),
          visibility: text('visibility') as ClubVisibility,
          approval: text('approval') === 'yes',
          locationId: text('locationId') || null,
          discordWebhookUrl: text('discordWebhookUrl'),
        },
      })
      await router.navigate({ to: '/clubs/$id', params: { id: saved.id } })
    })
  }
  const known =
    !initial.locationId ||
    locations.some((row) => row.id === initial.locationId)
  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-4">
      <TextField
        name="name"
        label="Name"
        required
        maxLength={80}
        defaultValue={initial.name}
      />
      <SelectField
        name="visibility"
        label="Who can see it"
        hint="Names and rankings are only for members."
        defaultValue={initial.visibility}
      >
        {Object.entries(VISIBILITY_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      <SelectField
        name="approval"
        label="Joining"
        defaultValue={initial.approval ? 'yes' : 'no'}
      >
        <option value="yes">An organizer approves new members</option>
        <option value="no">People join right away</option>
      </SelectField>
      <SelectField
        name="locationId"
        label="Usual place"
        defaultValue={initial.locationId ?? ''}
      >
        <option value="">Not set</option>
        {!known && (
          <option value={initial.locationId ?? ''}>Current place</option>
        )}
        {locations.map((row) => (
          <option key={row.id} value={row.id}>
            {row.name}
          </option>
        ))}
      </SelectField>
      <TextAreaField
        name="description"
        label="Description"
        maxLength={2000}
        defaultValue={initial.description ?? ''}
      />
      <TextField
        name="discordWebhookUrl"
        label="Discord webhook"
        placeholder="https://discord.com/api/webhooks/…"
        hint="Posts new games and results, with names, in a channel. In Discord: Channel settings, Integrations, Webhooks. Only games that anyone with the link can see are posted."
        autoComplete="off"
        defaultValue={initial.discordWebhookUrl ?? ''}
      />
      <Button type="submit" size="lg" className="sm:w-fit" disabled={pending}>
        {id ? 'Save changes' : 'Create club'}
      </Button>
    </form>
  )
}

export function NewClubPage() {
  const locations = newRoute.useLoaderData()
  return (
    <>
      <PageHeader title="New club" />
      <ClubForm
        id={null}
        initial={{
          name: '',
          description: null,
          visibility: 'unlisted',
          approval: true,
          locationId: null,
          discordWebhookUrl: null,
        }}
        locations={locations}
      />
    </>
  )
}

export function EditClubPage() {
  const { page, locations } = editRoute.useLoaderData()
  const { club } = page
  const router = useRouter()
  const { run } = useAction()
  return (
    <>
      <PageHeader title={`Edit ${club.name}`} />
      <ClubForm
        id={club.id}
        initial={{ ...club, discordWebhookUrl: page.discordWebhookUrl }}
        locations={locations}
      />
      <div className="mt-12 max-w-2xl border-t border-rule pt-6">
        <ConfirmButton
          variant="outline"
          className="text-danger"
          title={`Delete ${club.name}?`}
          description="Its members, seasons and rankings are gone for good. The games stay, without a club."
          confirm="Delete club"
          onConfirm={() =>
            run(async () => {
              await deleteClub({ data: { id: club.id } })
              await router.navigate({ to: '/clubs' })
            })
          }
        >
          Delete club
        </ConfirmButton>
      </div>
    </>
  )
}
