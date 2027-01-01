import { createFileRoute } from '@tanstack/react-router'
import { ProfilePage } from '#/components/account/profile-page'
import { getPushKey } from '#/lib/notifications/notifications.functions'
import { getAccount } from '#/lib/auth/viewer.functions'

export const Route = createFileRoute('/_app/account/')({
  loader: async () => {
    const [account, pushKey] = await Promise.all([getAccount(), getPushKey()])
    return { ...account, pushKey }
  },
  component: ProfilePage,
})
