import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { db } from '#/db'
import { requireViewer, withViewer } from '#/lib/auth/viewer.functions'
import { idSchema, usernameInput } from '#/lib/tournaments/schemas'
import { seriesSchema } from './schemas'
import * as service from './series.server'

const memberSchema = z.object({ id: z.uuid(), userId: z.string().min(1) })

export const getSeriesList = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(({ context }) => service.listSeries(db, context.viewer))

export const getManagedSeries = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(({ context }) => service.listManagedSeries(db, context.viewer))

export const getSeriesPage = createServerFn({ method: 'GET' })
  .middleware([withViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.getSeriesPage(db, context.viewer, data.id),
  )

export const saveSeries = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(seriesSchema.extend({ id: z.uuid().nullable() }))
  .handler(async ({ context, data: { id, ...values } }) => {
    if (!id) return service.createSeries(db, context.viewer, values)
    await service.updateSeries(db, context.viewer, id, values)
    return { id }
  })

export const deleteSeries = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.deleteSeries(db, context.viewer, data.id),
  )

export const joinSeries = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.joinSeries(db, context.viewer, data.id),
  )

export const addSeriesMember = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(usernameInput)
  .handler(({ context, data }) =>
    service.addSeriesMember(db, context.viewer, data.id, data.username),
  )

export const setSeriesRole = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(memberSchema.extend({ role: z.enum(['organizer', 'player']) }))
  .handler(({ context, data }) =>
    service.setSeriesRole(db, context.viewer, data.id, data.userId, data.role),
  )

export const removeSeriesMember = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(memberSchema)
  .handler(({ context, data }) =>
    service.removeSeriesMember(db, context.viewer, data.id, data.userId),
  )
