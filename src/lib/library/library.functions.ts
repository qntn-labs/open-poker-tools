import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { db } from '#/db'
import { requireViewer } from '#/lib/auth/viewer.functions'
import { idSchema } from '#/lib/tournaments/schemas'
import * as library from './library.server'
import { locationSchema, structureSchema } from './schemas'

const withId = { id: z.uuid().nullable() }

export const getLocations = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(({ context }) => library.listLocations(db, context.viewer))

export const saveLocation = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(locationSchema.extend(withId))
  .handler(({ context, data: { id, ...values } }) =>
    library.saveLocation(db, context.viewer, id, values),
  )

export const deleteLocation = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    library.deleteLocation(db, context.viewer, data.id),
  )

export const getStructures = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(({ context }) => library.listStructures(db, context.viewer))

export const saveStructure = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(structureSchema.extend(withId))
  .handler(({ context, data: { id, ...values } }) =>
    library.saveStructure(db, context.viewer, id, values),
  )

export const deleteStructure = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    library.deleteStructure(db, context.viewer, data.id),
  )
