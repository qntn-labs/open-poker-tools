import { createFileRoute } from '@tanstack/react-router'
import { TournamentPage } from '#/components/tournaments/tournament-page'
import { getTournamentPage } from '#/lib/tournaments/tournaments.functions'

export const Route = createFileRoute('/_app/tournaments/$id/')({
  loader: ({ params }) => getTournamentPage({ data: params }),
  head: ({ loaderData }) => ({
    meta: [
      {
        title: `${loaderData?.tournament.name ?? 'Tournament'} · Open Poker Tools`,
      },
    ],
  }),
  component: TournamentPage,
})
