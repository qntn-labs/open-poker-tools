import { createFileRoute } from '@tanstack/react-router'
import { ClubListPage } from '#/components/clubs/club-forms'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { getClubs } from '#/lib/clubs/clubs.functions'

export const Route = createFileRoute('/_app/clubs/')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: () => getClubs(),
  head: () => ({ meta: [{ title: 'Clubs · Open Poker Tools' }] }),
  component: ClubListPage,
})
