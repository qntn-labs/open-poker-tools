import { createFileRoute } from '@tanstack/react-router'
import { db } from '#/db'
import { avatarResponse } from '#/lib/account/avatars.server'

export const Route = createFileRoute('/api/avatars/$userId')({
  server: {
    handlers: { GET: ({ params }) => avatarResponse(db, params.userId) },
  },
})
