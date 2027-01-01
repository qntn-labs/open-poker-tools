import { getRouteApi, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import type { ComponentProps } from 'react'
import { PageHeader } from '#/components/layout/app-shell'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { useAction } from '#/hooks/use-action'
import { clubDefaults, emptyForm, toForm } from '#/lib/tournaments/form'
import type { TournamentInput } from '#/lib/tournaments/schemas'
import {
  cancelTournament,
  deleteTournament,
} from '#/lib/tournaments/tournaments.functions'
import { TournamentForm } from './tournament-form'

const newRoute = getRouteApi('/_app/tournaments/new')
const editRoute = getRouteApi('/_app/tournaments/$id/edit')

export function NewTournamentPage() {
  const choices = newRoute.useLoaderData()
  const { club } = newRoute.useSearch()
  const [initial] = useState(() => {
    const empty = emptyForm()
    const chosen = choices.clubs.find((row) => row.id === club)
    return { ...empty, ...clubDefaults(chosen, empty) }
  })
  return (
    <>
      <PageHeader title="New game" />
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
      <div className="mt-12 grid max-w-3xl justify-items-start gap-4 border-t border-rule pt-6">
        {tournament.status === 'scheduled' && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <ConfirmButton
              variant="outline"
              className="text-danger"
              title={`Cancel ${tournament.name}?`}
              description="Everyone who joined or is invited is told. You can bring the game back later."
              confirm="Cancel this game"
              dismiss="Keep it"
              onConfirm={() =>
                run(async () => {
                  await cancelTournament({ data: { id: tournament.id } })
                  await router.navigate({
                    to: '/tournaments/$id',
                    params: { id: tournament.id },
                  })
                }, 'The game is canceled')
              }
            >
              Cancel this game
            </ConfirmButton>
            <p className="text-sm text-muted-foreground">
              Deleting it tells nobody.
            </p>
          </div>
        )}
        <DeleteGameButton tournament={tournament} />
      </div>
    </>
  )
}

export function DeleteGameButton({
  tournament: { id, name },
  size,
}: {
  tournament: { id: string; name: string }
  size?: ComponentProps<typeof ConfirmButton>['size']
}) {
  const router = useRouter()
  const { run } = useAction()
  return (
    <ConfirmButton
      variant="outline"
      size={size}
      className="text-danger"
      title={`Delete ${name}?`}
      description="This removes the game, its players and its results for everyone. It cannot be undone."
      confirm="Delete game"
      onConfirm={() =>
        run(async () => {
          await deleteTournament({ data: { id } })
          await router.navigate({ to: '/tournaments' })
        })
      }
    >
      Delete game
    </ConfirmButton>
  )
}
