import { and, count, desc, eq, inArray, sum } from 'drizzle-orm'
import type { Db } from '#/db'
import {
  chipPurchases,
  clubMembers,
  clubs,
  entries,
  results,
  tournamentPlayers,
  tournaments,
} from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import type { PlayedGame } from './stats'

/** Every finished game the viewer played, newest first. For their eyes only. */
export async function listMyResults(
  db: Db,
  viewer: Viewer,
): Promise<PlayedGame[]> {
  const rows = await db
    .select({
      id: tournaments.id,
      playerId: results.playerId,
      name: tournaments.name,
      startsAt: tournaments.startsAt,
      currency: tournaments.currency,
      buyInCents: tournaments.buyInCents,
      place: results.place,
      entries: results.entries,
      knockouts: results.knockouts,
      prizeCents: results.prizeCents,
      wonBountyCents: results.bountyCents,
      clubId: clubs.id,
      clubName: clubs.name,
    })
    .from(results)
    .innerJoin(tournamentPlayers, eq(tournamentPlayers.id, results.playerId))
    .innerJoin(tournaments, eq(tournaments.id, results.tournamentId))
    // A club someone is no longer in may be private, so it stays unnamed.
    .leftJoin(
      clubMembers,
      and(
        eq(clubMembers.clubId, tournaments.clubId),
        eq(clubMembers.userId, viewer.id),
      ),
    )
    .leftJoin(clubs, eq(clubs.id, clubMembers.clubId))
    .where(eq(tournamentPlayers.userId, viewer.id))
    .orderBy(desc(tournaments.startsAt))
  if (rows.length === 0) return []
  const [fields, bought] = await Promise.all([
    db
      .select({ id: results.tournamentId, players: count() })
      .from(results)
      .where(
        inArray(
          results.tournamentId,
          rows.map((row) => row.id),
        ),
      )
      .groupBy(results.tournamentId),
    db
      .select({ playerId: entries.playerId, cents: sum(chipPurchases.cents) })
      .from(chipPurchases)
      .innerJoin(entries, eq(entries.id, chipPurchases.entryId))
      .where(
        inArray(
          entries.playerId,
          rows.map((row) => row.playerId),
        ),
      )
      .groupBy(entries.playerId),
  ])
  const players = new Map(fields.map((row) => [row.id, row.players]))
  const purchases = new Map(
    bought.map((row) => [row.playerId, Number(row.cents)]),
  )
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    startsAt: row.startsAt,
    currency: row.currency,
    club:
      row.clubId && row.clubName
        ? { id: row.clubId, name: row.clubName }
        : null,
    place: row.place,
    players: players.get(row.id) ?? 0,
    knockouts: row.knockouts,
    spentCents:
      row.entries * row.buyInCents + (purchases.get(row.playerId) ?? 0),
    wonCents: row.prizeCents + row.wonBountyCents,
  }))
}
