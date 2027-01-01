import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { ResetPasswordPage } from '#/components/auth/auth-pages'

export const Route = createFileRoute('/_app/reset-password')({
  validateSearch: z.object({ token: z.string().optional().catch(undefined) }),
  component: RouteComponent,
})

function RouteComponent() {
  const { token } = Route.useSearch()
  return <ResetPasswordPage token={token} />
}
