import { createFileRoute } from '@tanstack/react-router'
import { HomePage } from '#/components/app/home-page'
import { getTournaments } from '#/lib/tournaments/tournaments.functions'

export const Route = createFileRoute('/_app/')({
  loader: () => getTournaments(),
  component: HomePage,
})
