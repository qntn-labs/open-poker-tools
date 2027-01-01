import { createFileRoute, redirect } from '@tanstack/react-router'
import { EditClubPage } from '#/components/clubs/club-forms'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { getClubPage } from '#/lib/clubs/clubs.functions'
import { getLocations } from '#/lib/library/library.functions'

export const Route = createFileRoute('/_app/clubs/$id/edit')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: async ({ params }) => {
    const [page, locations] = await Promise.all([
      getClubPage({ data: params }),
      getLocations(),
    ])
    if (!page.can.manage) throw redirect({ to: '/clubs/$id', params })
    return { page, locations }
  },
  head: () => ({ meta: [{ title: 'Edit club · Open Poker Tools' }] }),
  component: EditClubPage,
})
