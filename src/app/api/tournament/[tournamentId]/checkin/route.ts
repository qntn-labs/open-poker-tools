import { db } from '@/db';
import { tournamentRankingsTable } from '@/db/schema';
import { HttpStatusCode } from 'axios';

export const POST = async (
  req: Request,
  { params }: { params: { tournamentId: string } }
) => {
  try {
    const body = await req.json();
    const playerId = body.playerId;
    const tournamentId = parseInt(params.tournamentId);
    if (isNaN(tournamentId))
      return Response.json(
        { body: 'Invalid tournament ID' },
        { status: HttpStatusCode.BadRequest }
      );
    if (!playerId)
      return Response.json(
        { body: 'Player ID is required' },
        { status: HttpStatusCode.BadRequest }
      );
    if (isNaN(playerId))
      return Response.json(
        { body: 'Invalid player ID' },
        { status: HttpStatusCode.BadRequest }
      );
    const created = await db
      .insert(tournamentRankingsTable)
      .values({ playerId, tournamentId })
      .returning();
    if (created)
      return Response.json(
        { body: 'Player checked in' },
        { status: HttpStatusCode.Created }
      );
    throw new Error('Failed to check in player');
  } catch (e) {
    console.error(e);
    return Response.json(
      { body: 'Failed to check in player' },
      { status: HttpStatusCode.InternalServerError }
    );
  }
};
