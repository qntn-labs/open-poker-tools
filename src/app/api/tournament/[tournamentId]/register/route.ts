import { HttpStatusCode } from 'axios';
import { sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { tournamentPlayersTable, usersTable } from '@/db/schema';
import { getUser } from '@/lib/auth';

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
      .insert(tournamentPlayersTable)
      .values({
        tournamentId,
        playerId: user.playerId,
      })
      .onConflictDoNothing();
    return Response.json({ message: 'Player registered' });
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
