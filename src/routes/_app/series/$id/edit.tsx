import { createFileRoute, redirect } from '@tanstack/react-router'
import { EditSeriesPage } from '#/components/series/series-pages'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { getLocations } from '#/lib/library/library.functions'
import { getSeriesPage } from '#/lib/series/series.functions'

export const Route = createFileRoute('/_app/series/$id/edit')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: async ({ params }) => {
    const [page, locations] = await Promise.all([
      getSeriesPage({ data: params }),
      getLocations(),
    ])
    if (!page.can.manage) throw redirect({ to: '/series/$id', params })
    return { page, locations }
  },
  head: () => ({ meta: [{ title: 'Edit series · Open Poker Tools' }] }),
  component: EditSeriesPage,
})
