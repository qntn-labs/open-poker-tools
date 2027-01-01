import { createFileRoute } from '@tanstack/react-router'
import { SignInPage } from '#/components/auth/auth-pages'
import { redirectSearchSchema } from '#/lib/auth/schemas'

export const Route = createFileRoute('/_app/sign-in')({
  validateSearch: redirectSearchSchema,
  head: () => ({ meta: [{ title: 'Sign in · Open Poker Tools' }] }),
  component: RouteComponent,
})

function RouteComponent() {
  const { redirect } = Route.useSearch()
  return <SignInPage redirect={redirect} />
}
