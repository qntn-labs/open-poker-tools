import { createFileRoute } from '@tanstack/react-router'
import { SignUpPage } from '#/components/auth/auth-pages'
import { redirectSearchSchema } from '#/lib/auth/schemas'

export const Route = createFileRoute('/_app/sign-up')({
  validateSearch: redirectSearchSchema,
  head: () => ({ meta: [{ title: 'Create an account · Open Poker Tools' }] }),
  component: RouteComponent,
})

function RouteComponent() {
  const { redirect } = Route.useSearch()
  return <SignUpPage redirect={redirect} />
}
