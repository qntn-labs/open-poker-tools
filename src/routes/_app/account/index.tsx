import { createFileRoute } from '@tanstack/react-router'
import { ProfilePage } from '#/components/account/profile-page'
import { getAccount } from '#/lib/auth/viewer.functions'

export const Route = createFileRoute('/_app/account/')({
  loader: () => getAccount(),
  component: ProfilePage,
})
