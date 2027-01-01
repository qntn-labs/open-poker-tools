import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { ResultsPage } from '#/components/results/results-page'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { getMyResults } from '#/lib/results/results.functions'

export const Route = createFileRoute('/_app/results')({
  validateSearch: z.object({ club: z.uuid().optional().catch(undefined) }),
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: () => getMyResults(),
  head: () => ({ meta: [{ title: 'Your results · Open Poker Tools' }] }),
  component: ResultsPage,
})
