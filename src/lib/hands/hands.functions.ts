import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { db } from '#/db'
import { requireViewer, withViewer } from '#/lib/auth/viewer.functions'
import { idSchema } from '#/lib/tournaments/schemas'
import * as service from './hands.server'
import { handDetailsSchema, saveHandSchema } from './schemas'

export const getHands = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(({ context }) => service.listHands(db, context.viewer))

export const getHand = createServerFn({ method: 'GET' })
  .middleware([withViewer])
  .validator(idSchema)
  .handler(({ context, data }) => service.getHand(db, context.viewer, data.id))

export const saveHand = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(saveHandSchema)
  .handler(({ context, data }) => service.createHand(db, context.viewer, data))

export const updateHandDetails = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(handDetailsSchema.extend({ id: z.uuid() }))
  .handler(({ context, data: { id, ...values } }) =>
    service.updateHand(db, context.viewer, id, values),
  )

export const shareHand = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(z.object({ id: z.uuid(), shared: z.boolean() }))
  .handler(({ context, data: { id, shared } }) =>
    service.updateHand(db, context.viewer, id, { shared }),
  )

export const deleteHand = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.deleteHand(db, context.viewer, data.id),
  )
