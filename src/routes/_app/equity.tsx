import { createFileRoute } from '@tanstack/react-router'
import { EquityPage } from '#/components/equity/equity-page'

export const Route = createFileRoute('/_app/equity')({
  head: () => ({
    meta: [
      { title: 'Poker equity calculator · Open Poker Tools' },
      {
        name: 'description',
        content:
          'Compare up to eight Hold’em hands on any board. Exact odds when every hand is known.',
      },
    ],
  }),
  component: EquityPage,
})
