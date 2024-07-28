import { db } from '@/db';
import {
  tournamentPlayersTable,
  playersTable,
  tournamentModeratorsTable,
  tournamentRankingsTable,
  usersTable,
} from '@/db/schema';
import { TournamentPlayer } from '@/types';
import { sql, eq, and } from 'drizzle-orm';

export const GET = async (
  req: Request,
  { params }: { params: { tournamentId: string } }
) => {
  try {
    const tournamentId = parseInt(params.tournamentId);
    const players = await db
      .select({
        id: tournamentPlayersTable.playerId,
        name: playersTable.nickname,
        mod: sql<boolean>`CAST(CASE WHEN ${tournamentModeratorsTable.userId} IS NOT NULL THEN 1 ELSE 0 END AS BOOLEAN)`,
        checkedIn: sql<boolean>`CAST(CASE WHEN ${tournamentRankingsTable.playerId} IS NOT NULL THEN 1 ELSE 0 END AS BOOLEAN)`,
        position: tournamentRankingsTable.position,
        prize: tournamentRankingsTable.prize,
        bounty: tournamentRankingsTable.bounty,
        koCount: tournamentRankingsTable.koCount,
      })
      .from(tournamentPlayersTable)
      .innerJoin(
        playersTable,
        eq(tournamentPlayersTable.playerId, playersTable.id)
      )
      .leftJoin(
        usersTable,
        eq(tournamentPlayersTable.playerId, usersTable.playerId)
      )
      .leftJoin(
        tournamentModeratorsTable,
        and(
          eq(usersTable.id, tournamentModeratorsTable.userId),
          eq(
            tournamentPlayersTable.tournamentId,
            tournamentModeratorsTable.tournamentId
          )
        )
      )
      .leftJoin(
        tournamentRankingsTable,
        and(
          eq(tournamentPlayersTable.playerId, tournamentRankingsTable.playerId),
          eq(
            tournamentPlayersTable.tournamentId,
            tournamentRankingsTable.tournamentId
          )
        )
      )
      .where(eq(tournamentPlayersTable.tournamentId, tournamentId));
    return players as TournamentPlayer[];
  } catch (e) {
    console.error(e);
    return null;
  }
};
