import { getRouteApi, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { PageHeader } from '#/components/layout/app-shell'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { useAction } from '#/hooks/use-action'
import { emptyForm, toForm } from '#/lib/tournaments/form'
import type { TournamentInput } from '#/lib/tournaments/schemas'
import { deleteTournament } from '#/lib/tournaments/tournaments.functions'
import { TournamentForm } from './tournament-form'

const newRoute = getRouteApi('/_app/tournaments/new')
const editRoute = getRouteApi('/_app/tournaments/$id/edit')

export function NewTournamentPage() {
  const choices = newRoute.useLoaderData()
  const [initial] = useState(emptyForm)
  return (
    <>
      <PageHeader title="New tournament" />
      <TournamentForm
        id={null}
        initial={initial}
        started={false}
        choices={choices}
      />
    </>
  )
}

export function EditTournamentPage() {
  const { page, choices } = editRoute.useLoaderData()
  const { tournament } = page
  const [initial] = useState(() =>
    toForm({
      ...tournament,
      currency: tournament.currency as TournamentInput['currency'],
    }),
  )
  const router = useRouter()
  const { run } = useAction()
  return (
    <>
      <PageHeader title={`Edit ${tournament.name}`} />
      <TournamentForm
        id={tournament.id}
        initial={initial}
        started={tournament.status !== 'scheduled'}
        choices={choices}
      />
      <div className="mt-12 max-w-3xl border-t border-rule pt-6">
        <ConfirmButton
          variant="outline"
          className="text-danger"
          title={`Delete ${tournament.name}?`}
          description="This removes the tournament, its players and its results for everyone. It cannot be undone."
          confirm="Delete tournament"
          onConfirm={() =>
            run(async () => {
              await deleteTournament({ data: { id: tournament.id } })
              await router.navigate({ to: '/tournaments' })
            })
          }
        >
          Delete tournament
        </ConfirmButton>
      </div>
    </>
  )
}
