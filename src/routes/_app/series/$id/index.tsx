import { createFileRoute } from '@tanstack/react-router'
import { SeriesPage } from '#/components/series/series-pages'
import { getSeriesPage } from '#/lib/series/series.functions'

export const Route = createFileRoute('/_app/series/$id/')({
  loader: ({ params }) => getSeriesPage({ data: params }),
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.series.name ?? 'Series'} · Open Poker Tools` },
    ],
  }),
  component: SeriesPage,
})
