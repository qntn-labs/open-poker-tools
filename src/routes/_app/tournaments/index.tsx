import { createFileRoute } from '@tanstack/react-router'
import { TournamentsPage } from '#/components/tournaments/tournaments-page'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { getTournaments } from '#/lib/tournaments/tournaments.functions'

export const Route = createFileRoute('/_app/tournaments/')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: () => getTournaments(),
  head: () => ({ meta: [{ title: 'Games · Open Poker Tools' }] }),
  component: TournamentsPage,
})
