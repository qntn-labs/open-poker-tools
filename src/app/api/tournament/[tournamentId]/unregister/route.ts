import { db } from '@/db';
import { tournamentPlayersTable } from '@/db/schema';
import { getUser } from '@/lib/auth';
import { HttpStatusCode } from 'axios';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

export const POST = async (
  req: Request,
  { params }: { params: { tournamentId: string } }
) => {
  try {
    const tournamentId = z.coerce.number().min(1).parse(params.tournamentId);
    const user = await getUser();
    if (!user)
      return Response.json(
        { message: 'Unauthorized' },
        { status: HttpStatusCode.Unauthorized }
      );
    await db
      .delete(tournamentPlayersTable)
      .where(
        and(
          eq(tournamentPlayersTable.tournamentId, tournamentId),
          eq(tournamentPlayersTable.playerId, user.playerId)
        )
      );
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
