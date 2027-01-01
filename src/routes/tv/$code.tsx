import { createFileRoute } from '@tanstack/react-router'
import { TvClock } from '#/components/tv/tv-clock'
import { getDisplay } from '#/lib/tournaments/tournaments.functions'

export const Route = createFileRoute('/tv/$code')({
  loader: ({ params }) => getDisplay({ data: params }),
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.name ?? 'Tournament'} clock` },
      // The code in the address is the only thing protecting this page.
      { name: 'robots', content: 'noindex' },
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: TvClock,
})
