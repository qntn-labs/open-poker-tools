import { createFileRoute } from '@tanstack/react-router'
import { NewClubPage } from '#/components/clubs/club-forms'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { getLocations } from '#/lib/library/library.functions'

export const Route = createFileRoute('/_app/clubs/new')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: () => getLocations(),
  head: () => ({ meta: [{ title: 'New club · Open Poker Tools' }] }),
  component: NewClubPage,
})
