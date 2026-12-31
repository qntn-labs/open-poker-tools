import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { db } from '#/db'
import { requireViewer } from '#/lib/auth/viewer.functions'
import * as avatars from './avatars.server'

export const saveAvatar = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(z.object({ jpeg: z.string().max(300_000) }))
  .handler(({ context, data }) =>
    avatars.saveAvatar(db, context.viewer, data.jpeg),
  )

export const removeAvatar = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .handler(({ context }) => avatars.removeAvatar(db, context.viewer))
