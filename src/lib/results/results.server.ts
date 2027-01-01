import { and, count, desc, eq, inArray, isNotNull, sql, sum } from 'drizzle-orm'
import type { Db } from '#/db'
import {
  cashGames,
  cashMoves,
  cashPlayers,
  chipPurchases,
  clubMembers,
  clubs,
  entries,
  results,
  tournamentPlayers,
  tournaments,
} from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import type { MoveKind } from '#/lib/cash/cash'
import type { CashResult, PlayedGame, Result } from './stats'

/** Everything the viewer played, newest first. For their eyes only. */
export async function listMyResults(db: Db, viewer: Viewer): Promise<Result[]> {
  const all = await Promise.all([
    listTournamentResults(db, viewer),
    listCashResults(db, viewer),
  ])
  return all
    .flat()
    .toSorted((a, b) => b.startsAt.getTime() - a.startsAt.getTime())
}

/** Only ended games, where the money adds up. */
async function listCashResults(db: Db, viewer: Viewer): Promise<CashResult[]> {
  const total = (kind: MoveKind) =>
    sql`coalesce(sum(${cashMoves.cents}) filter (where ${cashMoves.kind} = ${kind}), 0)`.mapWith(
      Number,
    )
  const rows = await db
    .select({
      id: cashGames.id,
      name: cashGames.name,
      startsAt: cashGames.startsAt,
      currency: cashGames.currency,
      spentCents: total('buyIn'),
      wonCents: total('cashOut'),
      clubId: clubs.id,
      clubName: clubs.name,
    })
    .from(cashPlayers)
    .innerJoin(cashGames, eq(cashGames.id, cashPlayers.cashGameId))
    .innerJoin(cashMoves, eq(cashMoves.playerId, cashPlayers.id))
    .leftJoin(
      clubMembers,
      and(
        eq(clubMembers.clubId, cashGames.clubId),
        eq(clubMembers.userId, viewer.id),
      ),
    )
    .leftJoin(clubs, eq(clubs.id, clubMembers.clubId))
    .where(and(eq(cashPlayers.userId, viewer.id), isNotNull(cashGames.endedAt)))
    .groupBy(cashGames.id, clubs.id)
  return rows.map(({ clubId, clubName, ...row }) => ({
    ...row,
    kind: 'cash',
    club: clubId && clubName ? { id: clubId, name: clubName } : null,
  }))
}

async function listTournamentResults(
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
    kind: 'tournament',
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
