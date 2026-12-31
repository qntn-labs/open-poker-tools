import { createFileRoute } from '@tanstack/react-router'
import { TournamentsPage } from '#/components/tournaments/tournaments-page'
import { getTournaments } from '#/lib/tournaments/tournaments.functions'

export const Route = createFileRoute('/_app/tournaments/')({
  loader: () => getTournaments(),
  head: () => ({ meta: [{ title: 'Tournaments · Open Poker Tools' }] }),
  component: TournamentsPage,
})
