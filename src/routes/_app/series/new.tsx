import { createFileRoute } from '@tanstack/react-router'
import { NewSeriesPage } from '#/components/series/series-pages'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { getLocations } from '#/lib/library/library.functions'

export const Route = createFileRoute('/_app/series/new')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: () => getLocations(),
  head: () => ({ meta: [{ title: 'New series · Open Poker Tools' }] }),
  component: NewSeriesPage,
})
