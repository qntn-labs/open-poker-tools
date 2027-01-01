import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { db } from '#/db'
import { requireViewer } from '#/lib/auth/viewer.functions'
import { guestSchema, idSchema } from '#/lib/tournaments/schemas'
import * as service from './cash.server'
import { cashGameSchema, moveSchema } from './schemas'

const playerSchema = z.object({ playerId: z.uuid() })

export const getCashGame = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.getCashGame(db, context.viewer, data.id),
  )

export const getCashPeople = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.listCashPeople(db, context.viewer, data.id),
  )

export const saveCashGame = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(
    z.object({
      target: z.union([
        z.object({ id: z.uuid() }),
        z.object({ clubId: z.uuid() }),
      ]),
      values: cashGameSchema,
    }),
  )
  .handler(({ context, data }) =>
    service.saveCashGame(db, context.viewer, data.target, data.values),
  )

export const deleteCashGame = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.deleteCashGame(db, context.viewer, data.id),
  )

export const addCashPlayer = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(guestSchema.extend({ userId: z.string().min(1).nullable() }))
  .handler(({ context, data: { id, ...person } }) =>
    service.addCashPlayer(db, context.viewer, id, person),
  )

export const removeCashPlayer = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(playerSchema)
  .handler(({ context, data }) =>
    service.removeCashPlayer(db, context.viewer, data.playerId),
  )

export const moveCash = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(moveSchema)
  .handler(({ context, data }) => service.moveCash(db, context.viewer, data))

export const undoCashMove = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(playerSchema.extend({ moveId: z.number().int() }))
  .handler(({ context, data }) =>
    service.undoCashMove(db, context.viewer, data.playerId, data.moveId),
  )

export const endCashGame = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema.extend({ ended: z.boolean() }))
  .handler(({ context, data }) =>
    service.endCashGame(db, context.viewer, data.id, data.ended),
  )
