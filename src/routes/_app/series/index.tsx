import { createFileRoute } from '@tanstack/react-router'
import { SeriesListPage } from '#/components/series/series-pages'
import { getSeriesList } from '#/lib/series/series.functions'

export const Route = createFileRoute('/_app/series/')({
  loader: () => getSeriesList(),
  head: () => ({ meta: [{ title: 'Series · Open Poker Tools' }] }),
  component: SeriesListPage,
})
