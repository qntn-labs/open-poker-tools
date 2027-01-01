import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { NewTournamentPage } from '#/components/tournaments/edit-pages'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { loadChoices } from '#/lib/tournaments/choices'

export const Route = createFileRoute('/_app/tournaments/new')({
  // The form shows times in the organizer's time zone, which only the browser knows.
  ssr: false,
  validateSearch: z.object({ club: z.uuid().optional().catch(undefined) }),
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: () => loadChoices(),
  head: () => ({ meta: [{ title: 'New game · Open Poker Tools' }] }),
  component: NewTournamentPage,
})
