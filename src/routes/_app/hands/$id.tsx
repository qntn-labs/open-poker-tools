import { createFileRoute } from '@tanstack/react-router'
import { HandPage } from '#/components/hands/hand-page'
import { getHand } from '#/lib/hands/hands.functions'

export const Route = createFileRoute('/_app/hands/$id')({
  loader: ({ params }) => getHand({ data: params }),
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? 'Hand'} · Open Poker Tools` },
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: HandPage,
})
