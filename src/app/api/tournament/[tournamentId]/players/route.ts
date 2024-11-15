import { and, eq, sql } from 'drizzle-orm';

import { db } from '@/db';
import {
  playersTable,
  tournamentPlayersTable,
  tournamentRankingsTable,
  usersTable,
} from '@/db/schema';
import { TournamentPlayer } from '@/types';

type Params = Promise<{ tournamentId: string }>;

export const GET = async (req: Request, segmentData: { params: Params }) => {
  try {
    const params = await segmentData.params;
    const tournamentId = parseInt(params.tournamentId);
    const players = await db
      .select({
        id: tournamentPlayersTable.playerId,
        name: playersTable.nickname,
        mod: tournamentPlayersTable.isModerator,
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
    return Response.json(players as TournamentPlayer[]);
  } catch (e) {
    console.error(e);
    return Response.json(
      { message: 'Error fetching players' },
      { status: 500 }
    );
  }
};
