import { HttpStatusCode } from 'axios';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { tournamentPlayersTable, tournamentRankingsTable } from '@/db/schema';
import { getUser } from '@/lib/auth';

const unregisterBodySchema = z.object({
  playerId: z.coerce.number().min(1).nullable().optional(),
});

type Params = Promise<{ tournamentId: string }>;

export const POST = async (req: Request, segmentData: { params: Params }) => {
  try {
    const params = await segmentData.params;
    const tournamentId = z.coerce.number().min(1).parse(params.tournamentId);
    const body = unregisterBodySchema.parse(
      (await req.json().catch(() => {})) ?? {}
    );
    const user = await getUser();
    if (!user)
      return Response.json(
        { message: 'Unauthorized' },
        { status: HttpStatusCode.Unauthorized }
      );

    // Get the player from the tournament
    const [player] =
      (await db
        .select({ mod: tournamentPlayersTable.isModerator })
        .from(tournamentPlayersTable)
        .where(
          and(
            eq(tournamentPlayersTable.tournamentId, tournamentId),
            eq(tournamentPlayersTable.playerId, body.playerId ?? user.playerId)
          )
        )) ?? [];

    if (!player) {
      return Response.json(
        { message: 'Player not found in the tournament' },
        { status: HttpStatusCode.NotFound }
      );
    }

    if (player.mod) {
      // Count mods in the series
      const [queryModCount] = await db
        .select({
          modCount: sql<string>`SUM(CASE WHEN ${tournamentPlayersTable.isModerator} = true THEN 1 ELSE 0 END)`,
        })
        .from(tournamentPlayersTable)
        .where(eq(tournamentPlayersTable.tournamentId, tournamentId));
      if (parseInt(queryModCount.modCount) === 1) {
        return Response.json(
          { message: 'Cannot unregister the last moderator' },
          { status: HttpStatusCode.BadRequest }
        );
      }
    }

    if (body.playerId && body.playerId !== user.playerId && !player.mod) {
      return Response.json(
        { message: 'You are not allowed to unregister other players' },
        { status: HttpStatusCode.BadRequest }
      );
    }

    await Promise.all([
      db
        .delete(tournamentPlayersTable)
        .where(
          and(
            eq(tournamentPlayersTable.tournamentId, tournamentId),
            eq(tournamentPlayersTable.playerId, body.playerId ?? user.playerId)
          )
        ),
      db
        .delete(tournamentRankingsTable)
        .where(
          and(
            eq(tournamentRankingsTable.tournamentId, tournamentId),
            eq(tournamentRankingsTable.playerId, body.playerId ?? user.playerId)
          )
        ),
    ]);

    return Response.json({ message: 'Player unregistered' });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return Response.json(
        { message: 'Bad request', errors: e.errors },
        { status: HttpStatusCode.BadRequest }
      );
    }
    console.error(e);
    return Response.json(
      { message: 'Internal server error' },
      { status: HttpStatusCode.InternalServerError }
    );
  }
};
