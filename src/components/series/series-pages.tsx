import { Link, getRouteApi, useRouter } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import type { FormEvent } from 'react'
import { PageHeader, useViewer } from '#/components/layout/app-shell'
import { TournamentList } from '#/components/tournaments/tournament-list'
import { UsernameForm } from '#/components/tournaments/tournament-page'
import { VISIBILITY_LABELS } from '#/components/tournaments/tournament-form'
import { Leaderboard } from './leaderboard'
import { Avatar } from '#/components/ui/avatar'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { SelectField, TextAreaField, TextField } from '#/components/ui/field'
import { Empty, Section } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import {
  addSeriesMember,
  deleteSeries,
  joinSeries,
  removeSeriesMember,
  saveSeries,
  setSeriesRole,
} from '#/lib/series/series.functions'
import type { SeriesPage as Page } from '#/lib/series/series.server'
import type { Visibility } from '#/lib/tournaments/permissions'
import { formText } from '#/lib/utils'

const listRoute = getRouteApi('/_app/series/')
const pageRoute = getRouteApi('/_app/series/$id/')
const newRoute = getRouteApi('/_app/series/new')
const editRoute = getRouteApi('/_app/series/$id/edit')

export function SeriesListPage() {
  const { mine, open } = listRoute.useLoaderData()
  return (
    <>
      <PageHeader
        title="Series"
        intro="A season, a league or a weekly game: tournaments that belong together."
      >
        <Button asChild>
          <Link to="/series/new">
            <Plus /> New series
          </Link>
        </Button>
      </PageHeader>
      <div className="grid grid-cols-1 gap-9">
        {mine.length > 0 && (
          <Section title="Yours">
            <SeriesList rows={mine} />
          </Section>
        )}
        <Section title="Open to everyone">
          {open.length > 0 ? (
            <SeriesList rows={open} />
          ) : (
            <Empty>There are no public series to join.</Empty>
          )}
        </Section>
      </div>
    </>
  )
}

function SeriesList({
  rows,
}: {
  rows: Array<{ id: string; name: string; description: string | null }>
}) {
  return (
    <ul className="drawn divide-y divide-rule overflow-hidden bg-card">
      {rows.map((row) => (
        <li key={row.id}>
          <Link
            to="/series/$id"
            params={{ id: row.id }}
            className="block px-4 py-3.5 -outline-offset-4 hover:bg-muted"
          >
            <span className="block text-lg font-semibold">{row.name}</span>
            {row.description && (
              <span className="line-clamp-1 text-muted-foreground">
                {row.description}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function SeriesPage() {
  const page = pageRoute.useLoaderData()
  const viewer = useViewer()
  const { series, can, role, members, tournaments, leaderboard } = page
  const { run, pending } = useAction()
  const id = series.id
  return (
    <>
      <PageHeader
        title={series.name}
        intro={
          <>
            {page.location && (
              <p>
                {[page.location.name, page.location.city]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            )}
            {series.description && (
              <p className="whitespace-pre-line">{series.description}</p>
            )}
          </>
        }
      >
        {can.join && (
          <Button
            disabled={pending}
            onClick={() =>
              void run(
                () => joinSeries({ data: { id } }),
                `You joined ${series.name}`,
              )
            }
          >
            Join series
          </Button>
        )}
        {can.manage && (
          <Button asChild variant="outline">
            <Link to="/series/$id/edit" params={{ id }}>
              Edit
            </Link>
          </Button>
        )}
        {role && viewer && (
          <ConfirmButton
            variant="outline"
            title={`Leave ${series.name}?`}
            description="You keep your results. To come back to a private series, an organizer has to add you."
            confirm="Leave series"
            onConfirm={() =>
              run(() => removeSeriesMember({ data: { id, userId: viewer.id } }))
            }
          >
            Leave
          </ConfirmButton>
        )}
      </PageHeader>
      <div className="grid grid-cols-1 gap-9 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid grid-cols-1 content-start gap-9">
          {leaderboard && <Leaderboard board={leaderboard} />}
          <Section title="Tournaments" aside={tournaments.length || undefined}>
            {tournaments.length > 0 ? (
              <TournamentList rows={tournaments} />
            ) : (
              <Empty>
                {role === 'organizer'
                  ? 'No tournaments yet. Create one and choose this series under More settings.'
                  : 'No tournaments yet.'}
              </Empty>
            )}
          </Section>
        </div>
        <Section title="Members" aside={members?.length}>
          {members ? (
            <div className="grid gap-3">
              <Members page={page} members={members} />
              {can.manage && (
                <UsernameForm
                  label="Add a member by username"
                  action="Add"
                  disabled={pending}
                  onSubmit={(username) =>
                    run(
                      () => addSeriesMember({ data: { id, username } }),
                      `${username} is in ${series.name}`,
                    )
                  }
                />
              )}
            </div>
          ) : (
            <Empty>Sign in to see the members.</Empty>
          )}
        </Section>
      </div>
    </>
  )
}

function Members({
  page: { can, series },
  members,
}: {
  page: Page
  members: NonNullable<Page['members']>
}) {
  const viewer = useViewer()
  const { run, pending } = useAction()
  return (
    <ul className="drawn divide-y divide-rule bg-card">
      {members.map((member) => {
        const organizer = member.role === 'organizer'
        const target = { id: series.id, userId: member.userId }
        return (
          <li
            key={member.userId}
            className="flex items-center gap-3 px-4 py-2.5"
          >
            <Avatar name={member.name} image={member.image} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{member.name}</span>
              {organizer && (
                <span className="text-sm text-muted-foreground">Organizer</span>
              )}
            </span>
            {can.manage && member.userId !== viewer?.id && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  aria-label={
                    organizer
                      ? `Make ${member.name} a player`
                      : `Make ${member.name} an organizer`
                  }
                  onClick={() =>
                    void run(() =>
                      setSeriesRole({
                        data: {
                          ...target,
                          role: organizer ? 'player' : 'organizer',
                        },
                      }),
                    )
                  }
                >
                  {organizer ? 'Demote' : 'Promote'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  aria-label={`Remove ${member.name}`}
                  onClick={() =>
                    void run(() => removeSeriesMember({ data: target }))
                  }
                >
                  Remove
                </Button>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}

type SeriesInitial = {
  name: string
  description: string | null
  visibility: Visibility
  locationId: string | null
  discordWebhookUrl: string | null
}

function SeriesForm({
  id,
  initial,
  locations,
}: {
  id: string | null
  initial: SeriesInitial
  locations: Array<{ id: string; name: string }>
}) {
  const router = useRouter()
  const { run, pending } = useAction()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const text = (name: string) => formText(data, name)
    void run(async () => {
      const saved = await saveSeries({
        data: {
          id,
          name: text('name'),
          description: text('description'),
          visibility: text('visibility') as Visibility,
          locationId: text('locationId') || null,
          discordWebhookUrl: text('discordWebhookUrl'),
        },
      })
      await router.navigate({ to: '/series/$id', params: { id: saved.id } })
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
        defaultValue={initial.visibility}
      >
        {Object.entries(VISIBILITY_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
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
        hint="Posts new tournaments and results, with names, in a channel. In Discord: Channel settings, Integrations, Webhooks. Private tournaments are never posted."
        autoComplete="off"
        defaultValue={initial.discordWebhookUrl ?? ''}
      />
      <Button type="submit" size="lg" className="sm:w-fit" disabled={pending}>
        {id ? 'Save changes' : 'Create series'}
      </Button>
    </form>
  )
}

export function NewSeriesPage() {
  const locations = newRoute.useLoaderData()
  return (
    <>
      <PageHeader title="New series" />
      <SeriesForm
        id={null}
        initial={{
          name: '',
          description: null,
          visibility: 'unlisted',
          locationId: null,
          discordWebhookUrl: null,
        }}
        locations={locations}
      />
    </>
  )
}

export function EditSeriesPage() {
  const { page, locations } = editRoute.useLoaderData()
  const router = useRouter()
  const { run } = useAction()
  return (
    <>
      <PageHeader title={`Edit ${page.series.name}`} />
      <SeriesForm
        id={page.series.id}
        initial={{
          ...page.series,
          discordWebhookUrl: page.discordWebhookUrl,
        }}
        locations={locations}
      />
      <div className="mt-12 max-w-2xl border-t border-rule pt-6">
        <ConfirmButton
          variant="outline"
          className="text-danger"
          title={`Delete ${page.series.name}?`}
          description="Its tournaments stay, but no longer belong to a series. This cannot be undone."
          confirm="Delete series"
          onConfirm={() =>
            run(async () => {
              await deleteSeries({ data: { id: page.series.id } })
              await router.navigate({ to: '/series' })
            })
          }
        >
          Delete series
        </ConfirmButton>
      </div>
    </>
  )
}
