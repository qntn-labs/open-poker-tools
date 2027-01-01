import { createFileRoute, redirect } from '@tanstack/react-router'
import { RunPage } from '#/components/tournaments/run-page'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { getTournamentPage } from '#/lib/tournaments/tournaments.functions'

export const Route = createFileRoute('/_app/tournaments/$id/run')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: async ({ params }) => {
    const page = await getTournamentPage({ data: params })
    if (!page.can.manage || page.tournament.status === 'canceled')
      throw redirect({ to: '/tournaments/$id', params })
    return page
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `Run ${loaderData?.tournament.name ?? 'game'}` }],
  }),
  component: RunPage,
})
