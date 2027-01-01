import { createFileRoute } from '@tanstack/react-router'
import { CashPage } from '#/components/cash/cash-page'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { getCashGame } from '#/lib/cash/cash.functions'

export const Route = createFileRoute('/_app/cash/$id')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: ({ params }) => getCashGame({ data: params }),
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.game.name ?? 'Game'} · Open Poker Tools` }],
  }),
  component: CashPage,
})
