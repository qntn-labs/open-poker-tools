import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { db } from '#/db'
import { requireViewer, withViewer } from '#/lib/auth/viewer.functions'
import {
  inBackground,
  notifyLinked,
  notifyMember,
  notifyPromoted,
  notifyRequest,
} from '#/lib/notifications/notify.server'
import {
  guestSchema,
  idSchema,
  nameSchema,
  usernameInput,
} from '#/lib/tournaments/schemas'
import * as service from './clubs.server'
import { CLUB_ROLES } from './roles'
import { scoringSchema } from './scoring'
import { clubSchema, inviteSchema, periodSchema } from './schemas'

const memberSchema = z.object({ id: z.uuid(), userId: z.string().min(1) })

export const getClubs = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(({ context }) => service.listClubs(db, context.viewer))

export const getManagedClubs = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(({ context }) => service.listManagedClubs(db, context.viewer))

export const getClubPage = createServerFn({ method: 'GET' })
  .middleware([withViewer])
  .validator(idSchema.extend({ invite: inviteSchema, period: periodSchema }))
  .handler(({ context, data: { id, ...options } }) =>
    service.getClubPage(db, context.viewer, id, options),
  )

export const getClubPlayer = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .validator(idSchema.extend({ key: z.string().min(1).max(200) }))
  .handler(({ context, data }) =>
    service.getClubPlayer(db, context.viewer, data.id, data.key),
  )

export const getSeasonClub = createServerFn({ method: 'GET' })
  .middleware([withViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.findSeasonClub(db, context.viewer, data.id),
  )

export const saveClub = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(clubSchema.extend({ id: z.uuid().nullable() }))
  .handler(async ({ context, data: { id, ...values } }) => {
    if (!id) return service.createClub(db, context.viewer, values)
    await service.updateClub(db, context.viewer, id, values)
    return { id }
  })

export const deleteClub = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.deleteClub(db, context.viewer, data.id),
  )

export const resetInvite = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.resetInvite(db, context.viewer, data.id),
  )

export const joinClub = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema.extend({ invite: inviteSchema }))
  .handler(async ({ context, data }) => {
    const { viewer } = context
    const answer = await service.joinClub(db, viewer, data.id, data.invite)
    if (answer === 'asked') inBackground(notifyRequest(db, viewer, data.id))
    return answer
  })

export const withdrawRequest = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.withdrawRequest(db, context.viewer, data.id),
  )

export const answerRequest = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(
    memberSchema.extend({ answer: z.enum(['accept', 'remove', 'block']) }),
  )
  .handler(async ({ context, data: { id, userId, answer } }) => {
    await service.answerRequest(db, context.viewer, id, userId, answer)
    if (answer === 'accept') {
      inBackground(notifyMember(db, context.viewer, id, userId))
    }
  })

export const addClubMember = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(usernameInput)
  .handler(async ({ context, data: { id, username } }) => {
    const { viewer } = context
    const { userId } = await service.addClubMember(db, viewer, id, username)
    inBackground(notifyMember(db, viewer, id, userId))
  })

export const setClubRole = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(memberSchema.extend({ role: z.enum(CLUB_ROLES) }))
  .handler(({ context, data }) =>
    service.setClubRole(db, context.viewer, data.id, data.userId, data.role),
  )

export const removeClubMember = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(memberSchema.extend({ block: z.boolean().optional() }))
  .handler(({ context, data: { id, userId, block } }) =>
    service.removeClubMember(db, context.viewer, id, userId, block),
  )

export const addClubGuest = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(guestSchema)
  .handler(({ context, data }) =>
    service.addClubGuest(db, context.viewer, data.id, data.name),
  )

export const removeClubGuest = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.removeClubGuest(db, context.viewer, data.id),
  )

export const linkClubGuest = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(usernameInput)
  .handler(async ({ context, data }) => {
    const { viewer } = context
    const { userId, games } = await service.linkClubGuest(
      db,
      viewer,
      data.id,
      data.username,
    )
    for (const { id, promoted } of games) {
      inBackground(notifyPromoted(db, id, promoted))
    }
    const ids = games.map((game) => game.id)
    inBackground(notifyLinked(db, viewer, userId, ids))
    return { games: games.length }
  })

const seasonSchema = z.object({ name: nameSchema })

export const createSeason = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(seasonSchema.extend({ clubId: z.uuid() }))
  .handler(({ context, data: { clubId, ...values } }) =>
    service.createSeason(db, context.viewer, clubId, values),
  )

export const updateSeason = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(seasonSchema.extend({ id: z.uuid(), scoring: scoringSchema }))
  .handler(({ context, data: { id, ...values } }) =>
    service.updateSeason(db, context.viewer, id, values),
  )

export const endSeason = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema.extend({ ended: z.boolean() }))
  .handler(({ context, data }) =>
    service.endSeason(db, context.viewer, data.id, data.ended),
  )

export const deleteSeason = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    service.deleteSeason(db, context.viewer, data.id),
  )

export const moveSeason = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema.extend({ toClubId: z.uuid() }))
  .handler(({ context, data }) =>
    service.moveSeason(db, context.viewer, data.id, data.toClubId),
  )
