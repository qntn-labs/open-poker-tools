import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { db } from '#/db'
import type { Viewer } from '#/lib/auth/viewer'
import {
  announceResults,
  announceTournament,
  inBackground,
  notifyChange,
  notifyInvited,
  notifyLinked,
  notifyPromoted,
  notifySeated,
  notifySignUp,
} from '#/lib/notifications/notify.server'
import { requireViewer, withViewer } from '#/lib/auth/viewer.functions'
import * as live from './live.server'
import * as seating from './seating.server'
import * as manage from './manage.server'
import * as people from './people.server'
import {
  buyChipsSchema,
  clockActionSchema,
  correctKnockoutSchema,
  dealSchema,
  eliminateSchema,
  guestSchema,
  idSchema,
  linkGuestSchema,
  moveSchema,
  playerSchema,
  tournamentSchema,
  undoBuyChipsSchema,
  usernameInput,
} from './schemas'
import * as view from './view.server'

// Both answer nothing: the browser has no use for other people's ids.
function tellPromoted({ id, promoted }: { id: string; promoted: string[] }) {
  inBackground(notifyPromoted(db, id, promoted))
}
function tellSeated(
  viewer: Viewer,
  { id, moved }: { id: string; moved: string[] },
) {
  inBackground(notifySeated(db, viewer, id, moved))
}

const personSchema = z.object({ id: z.uuid(), userId: z.string().min(1) })

export const getTournaments = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(({ context }) => manage.listTournaments(db, context.viewer))

export const getTournamentPage = createServerFn({ method: 'GET' })
  .middleware([withViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    view.getTournamentPage(db, context.viewer, data.id),
  )

export const getDisplay = createServerFn({ method: 'GET' })
  .validator(z.object({ code: z.string().trim().min(1).max(20) }))
  .handler(({ data }) => view.getDisplay(db, data.code))

export const saveTournament = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(z.object({ id: z.uuid().nullable(), values: tournamentSchema }))
  .handler(async ({ context, data: { id, values } }) => {
    if (!id) {
      const created = await manage.createTournament(db, context.viewer, values)
      inBackground(announceTournament(db, context.viewer, created.id))
      return created
    }
    const saved = await manage.updateTournament(db, context.viewer, id, values)
    tellPromoted(saved)
    if (saved.moved) inBackground(notifyChange(db, context.viewer, id, 'moved'))
    return { id }
  })

export const cancelTournament = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(async ({ context, data: { id } }) => {
    await manage.cancelTournament(db, context.viewer, id)
    inBackground(notifyChange(db, context.viewer, id, 'canceled'))
  })

export const restoreTournament = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(async ({ context, data: { id } }) => {
    await manage.restoreTournament(db, context.viewer, id)
    inBackground(notifyChange(db, context.viewer, id, 'restored'))
  })

export const deleteTournament = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    manage.deleteTournament(db, context.viewer, data.id),
  )

export const register = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(async ({ context, data: { id } }) => {
    const { status } = await manage.register(db, context.viewer, id)
    inBackground(notifySignUp(db, context.viewer, id, status))
  })

export const unregister = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(async ({ context, data: { id } }) => {
    tellPromoted(await manage.unregister(db, context.viewer, id))
    inBackground(notifySignUp(db, context.viewer, id, 'left'))
  })

export const declineGame = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(async ({ context, data: { id } }) => {
    const { wasIn, ...left } = await manage.decline(db, context.viewer, id)
    tellPromoted(left)
    // Only news for who counted on them.
    if (wasIn) inBackground(notifySignUp(db, context.viewer, id, 'declined'))
  })

export const invite = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(usernameInput)
  .handler(async ({ context, data }) => {
    const { userId } = await manage.invite(
      db,
      context.viewer,
      data.id,
      data.username,
    )
    inBackground(notifyInvited(db, context.viewer, data.id, userId))
  })

export const removeInvitation = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(personSchema)
  .handler(({ context, data }) =>
    manage.removeInvitation(db, context.viewer, data.id, data.userId),
  )

export const addGuest = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(guestSchema)
  .handler(({ context, data }) =>
    people.addGuest(db, context.viewer, data.id, data.name),
  )

export const getKnownPeople = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) =>
    people.listKnownPeople(db, context.viewer, data.id),
  )

export const addKnownPlayer = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(personSchema)
  .handler(({ context, data }) =>
    people.addKnownPlayer(db, context.viewer, data.id, data.userId),
  )

export const getGuestGames = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .validator(playerSchema)
  .handler(({ context, data }) =>
    people.listGuestGames(db, context.viewer, data.playerId),
  )

export const linkGuest = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(linkGuestSchema)
  .handler(async ({ context, data }) => {
    const { userId, games } = await people.linkGuest(
      db,
      context.viewer,
      data.playerId,
      data.username,
      data.others,
    )
    games.forEach(tellPromoted)
    inBackground(
      notifyLinked(
        db,
        context.viewer,
        userId,
        games.map((game) => game.id),
      ),
    )
  })

export const unlinkPlayer = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(playerSchema)
  .handler(({ context, data }) =>
    people.unlinkPlayer(db, context.viewer, data.playerId),
  )

export const removePlayer = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(playerSchema)
  .handler(async ({ context, data }) =>
    tellPromoted(
      await manage.removePlayerAsOrganizer(db, context.viewer, data.playerId),
    ),
  )

export const addOrganizer = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(usernameInput)
  .handler(({ context, data }) =>
    manage.addOrganizer(db, context.viewer, data.id, data.username),
  )

export const removeOrganizer = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(personSchema)
  .handler(({ context, data }) =>
    manage.removeOrganizer(db, context.viewer, data.id, data.userId),
  )

export const admitFromWaitlist = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(playerSchema)
  .handler(async ({ context, data }) =>
    tellPromoted(
      await live.admitFromWaitlist(db, context.viewer, data.playerId),
    ),
  )

export const buyIn = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(playerSchema)
  .handler(({ context, data }) => live.buyIn(db, context.viewer, data.playerId))

export const undoBuyIn = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(playerSchema)
  .handler(({ context, data }) =>
    live.undoBuyIn(db, context.viewer, data.playerId),
  )

export const buyChips = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(buyChipsSchema)
  .handler(({ context, data }) =>
    live.buyChips(db, context.viewer, data.playerId, data.kind, data.already),
  )

export const undoBuyChips = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(undoBuyChipsSchema)
  .handler(({ context, data }) =>
    live.undoBuyChips(db, context.viewer, data.playerId, data.purchaseId),
  )

export const eliminate = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(eliminateSchema)
  .handler(({ context, data }) =>
    live.eliminate(db, context.viewer, data.playerId, data.byPlayerId),
  )

export const undoElimination = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema.extend({ eliminationId: z.number().int() }))
  .handler(({ context, data }) =>
    live.undoElimination(db, context.viewer, data.id, data.eliminationId),
  )

export const correctKnockout = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(correctKnockoutSchema)
  .handler(({ context, data }) =>
    live.correctKnockout(db, context.viewer, data),
  )

export const controlClock = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(clockActionSchema)
  .handler(({ context, data }) =>
    live.controlClock(db, context.viewer, data.id, data.action),
  )

export const finish = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(async ({ context, data }) => {
    await live.finish(db, context.viewer, data.id)
    inBackground(announceResults(db, data.id))
  })

export const makeDeal = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(dealSchema)
  .handler(async ({ context, data }) => {
    await live.makeDeal(db, context.viewer, data)
    inBackground(announceResults(db, data.id))
  })

export const reopen = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(({ context, data }) => live.reopen(db, context.viewer, data.id))

export const drawSeats = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema)
  .handler(async ({ context, data }) =>
    tellSeated(context.viewer, await seating.draw(db, context.viewer, data.id)),
  )

export const movePlayer = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(moveSchema)
  .handler(async ({ context, data }) =>
    tellSeated(
      context.viewer,
      await seating.movePlayer(db, context.viewer, data),
    ),
  )

export const breakTable = createServerFn({ method: 'POST' })
  .middleware([requireViewer])
  .validator(idSchema.extend({ table: z.number().int() }))
  .handler(async ({ context, data }) =>
    tellSeated(
      context.viewer,
      await seating.breakTable(db, context.viewer, data.id, data.table),
    ),
  )
