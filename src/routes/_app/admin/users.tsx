import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { UsersPage } from '#/components/admin/users-page'
import { getUsers } from '#/lib/auth/admin.functions'

export const Route = createFileRoute('/_app/admin/users')({
  validateSearch: z.object({ search: z.string().optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ search: search.search ?? '' }),
  loader: ({ deps }) => getUsers({ data: deps }),
  head: () => ({ meta: [{ title: 'Accounts · Open Poker Tools' }] }),
  component: UsersPage,
})
