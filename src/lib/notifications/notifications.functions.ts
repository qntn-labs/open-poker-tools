import { createServerFn } from '@tanstack/react-start'
import { db } from '#/db'
import { requireViewer } from '#/lib/auth/viewer.functions'
import * as push from './push.server'
import { alertSchema, subscriptionSchema } from './schemas'

export const getPushKey = createServerFn({ method: 'GET' }).handler(
  () => push.pushPublicKey,
)

export const subscribePush = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(subscriptionSchema)
  .handler(({ context, data }) => push.subscribe(db, context.viewer, data))

export const unsubscribePush = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(subscriptionSchema.pick({ endpoint: true }))
  .handler(({ context, data }) =>
    push.unsubscribe(db, context.viewer, data.endpoint),
  )

export const getMutedAlerts = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(({ context }) => push.getMutedAlerts(db, context.viewer))

export const setAlert = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(alertSchema)
  .handler(({ context, data }) => push.setAlert(db, context.viewer, data))
