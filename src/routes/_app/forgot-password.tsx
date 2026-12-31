import { createFileRoute } from '@tanstack/react-router'
import { ForgotPasswordPage } from '#/components/auth/auth-pages'

export const Route = createFileRoute('/_app/forgot-password')({
  component: ForgotPasswordPage,
})
