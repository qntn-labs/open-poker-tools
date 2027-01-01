import { createFileRoute } from '@tanstack/react-router'
import { RecordHandPage } from '#/components/hands/record-page'
import { requireSignIn } from '#/lib/auth/viewer.functions'

export const Route = createFileRoute('/_app/hands/new')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  head: () => ({ meta: [{ title: 'Record a hand · Open Poker Tools' }] }),
  component: RecordHandPage,
})
