import { createFileRoute } from '@tanstack/react-router'
import { ClubPlayerPage } from '#/components/clubs/player-page'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { getClubPlayer } from '#/lib/clubs/clubs.functions'

export const Route = createFileRoute('/_app/clubs/$id/players/$key')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: ({ params }) => getClubPlayer({ data: params }),
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.name ?? 'Player'} · Open Poker Tools` }],
  }),
  component: ClubPlayerPage,
})
