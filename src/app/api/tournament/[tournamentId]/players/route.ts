import { and, asc, eq, sql } from 'drizzle-orm';

import { db } from '@/db';
import {
  playersTable,
  tournamentInvitationsTable,
  tournamentPlayersTable,
  tournamentRankingsTable,
} from '@/db/schema';
import { TournamentPlayer } from '@/types';
import { NextRequest } from 'next/server';

type Params = Promise<{ tournamentId: string }>;

export const GET = async (
  req: NextRequest,
  segmentData: { params: Params }
) => {
  try {
    const params = await segmentData.params;
    const tournamentId = parseInt(params.tournamentId);

    const selectInvited = req.nextUrl.searchParams.has('invited');
    if (selectInvited) {
      const invitedPlayers = await db
        .select({
          id: tournamentInvitationsTable.playerId,
          name: playersTable.nickname,
        })
        .from(tournamentInvitationsTable)
        .innerJoin(
          playersTable,
          eq(tournamentInvitationsTable.playerId, playersTable.id)
        )
        .where(and(eq(tournamentInvitationsTable.tournamentId, tournamentId)))
        .orderBy(asc(tournamentInvitationsTable.invitedAt));
      return Response.json(invitedPlayers);
    } else {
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
          tournamentRankingsTable,
          and(
            eq(
              tournamentPlayersTable.playerId,
              tournamentRankingsTable.playerId
            ),
            eq(
              tournamentPlayersTable.tournamentId,
              tournamentRankingsTable.tournamentId
            )
          )
        )
        .where(eq(tournamentPlayersTable.tournamentId, tournamentId))
        .orderBy(asc(tournamentPlayersTable.createdAt));
      return Response.json(players as TournamentPlayer[]);
    }
  } catch (e) {
    console.error(e);
    return Response.json(
      { message: 'Error fetching players' },
      { status: 500 }
    );
  }
};
