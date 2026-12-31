import { createFileRoute, redirect } from '@tanstack/react-router'
import { EditTournamentPage } from '#/components/tournaments/edit-pages'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { loadChoices } from '#/lib/tournaments/choices'
import { getTournamentPage } from '#/lib/tournaments/tournaments.functions'

export const Route = createFileRoute('/_app/tournaments/$id/edit')({
  // The form shows times in the organizer's time zone, which only the browser knows.
  ssr: false,
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: async ({ params }) => {
    const [page, choices] = await Promise.all([
      getTournamentPage({ data: params }),
      loadChoices(),
    ])
    if (!page.can.manage) throw redirect({ to: '/tournaments/$id', params })
    return { page, choices }
  },
  head: () => ({ meta: [{ title: 'Edit tournament · Open Poker Tools' }] }),
  component: EditTournamentPage,
})
