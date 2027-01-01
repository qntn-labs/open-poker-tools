import { createFileRoute } from '@tanstack/react-router'
import { HandsPage } from '#/components/hands/hands-page'
import { requireSignIn } from '#/lib/auth/viewer.functions'
import { getHands } from '#/lib/hands/hands.functions'

export const Route = createFileRoute('/_app/hands/')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  loader: () => getHands(),
  head: () => ({ meta: [{ title: 'Your hands · Open Poker Tools' }] }),
  component: HandsPage,
})
