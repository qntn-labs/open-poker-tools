import '@tanstack/react-start/server-only'
import { eq } from 'drizzle-orm'
import type { Db } from '#/db'
import { tournamentPlayers } from '#/db/schema'

/**
 * Runs just before an account is deleted. Other people's games keep the seat
 * under no name: without it, their places and prize pools would change.
 */
export async function leaveGamesAsGuest(db: Db, userId: string) {
  await db
    .update(tournamentPlayers)
    .set({ userId: null, guestName: 'Deleted player' })
    .where(eq(tournamentPlayers.userId, userId))
}
