import '@tanstack/react-start/server-only'
import { and, eq, ne, notExists, notInArray } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { Db } from '#/db'
import {
  series,
  seriesMembers,
  tournamentOrganizers,
  tournamentPlayers,
  tournaments,
} from '#/db/schema'
import { AppError } from '#/lib/errors'

export const DELETED_PLAYER = 'Deleted player'

/**
 * Runs just before an account is deleted. Other people's games keep the seat
 * under no name: without it, their places and prize pools would change.
 */
export function leaveEverything(db: Db, userId: string) {
  return db.transaction(async (tx) => {
    const otherOrganizer = alias(tournamentOrganizers, 'other_organizer')
    const [game] = await tx
      .select({ name: tournaments.name })
      .from(tournamentOrganizers)
      .innerJoin(
        tournaments,
        eq(tournaments.id, tournamentOrganizers.tournamentId),
      )
      .where(
        and(
          eq(tournamentOrganizers.userId, userId),
          // Nobody has to run a game that is over.
          notInArray(tournaments.status, ['finished', 'canceled']),
          notExists(
            tx
              .select({ id: otherOrganizer.userId })
              .from(otherOrganizer)
              .where(
                and(
                  eq(otherOrganizer.tournamentId, tournaments.id),
                  ne(otherOrganizer.userId, userId),
                ),
              ),
          ),
        ),
      )
      .limit(1)
    if (game) throw onlyOrganizer(game.name)

    const mine = await tx
      .select({ id: series.id, name: series.name })
      .from(seriesMembers)
      .innerJoin(series, eq(series.id, seriesMembers.seriesId))
      .where(
        and(
          eq(seriesMembers.userId, userId),
          eq(seriesMembers.role, 'organizer'),
        ),
      )
    for (const { id, name } of mine) {
      const others = await tx
        .select({ role: seriesMembers.role })
        .from(seriesMembers)
        .where(
          and(eq(seriesMembers.seriesId, id), ne(seriesMembers.userId, userId)),
        )
      // A series of one goes with its owner.
      if (others.length === 0) await tx.delete(series).where(eq(series.id, id))
      else if (!others.some(({ role }) => role === 'organizer'))
        throw onlyOrganizer(name)
    }

    await tx
      .update(tournamentPlayers)
      .set({ userId: null, guestName: DELETED_PLAYER })
      .where(eq(tournamentPlayers.userId, userId))
  })
}

const onlyOrganizer = (name: string) =>
  new AppError(
    `You are the only organizer of ${name}. Add another organizer or delete it first`,
  )
