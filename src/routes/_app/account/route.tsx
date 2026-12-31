import { createFileRoute } from '@tanstack/react-router'
import { AccountLayout } from '#/components/account/account-layout'
import { requireSignIn } from '#/lib/auth/viewer.functions'

export const Route = createFileRoute('/_app/account')({
  beforeLoad: ({ location }) => requireSignIn(location.href),
  head: () => ({ meta: [{ title: 'Your account · Open Poker Tools' }] }),
  component: AccountLayout,
})
