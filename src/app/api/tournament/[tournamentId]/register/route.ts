import { db } from '@/db';
import { playersTable, tournamentPlayersTable, usersTable } from '@/db/schema';
import { getUser } from '@/lib/auth';
import { HttpStatusCode } from 'axios';
import { sql } from 'drizzle-orm';
import { z } from 'zod';

const registerSchema = z.object({
  tournamentId: z.number().min(1),
});

export const POST = async (req: Request) => {
  try {
    const body = registerSchema.parse(await req.json());
    const user = await getUser();
    if (!user)
      return Response.json(
        { message: 'Unauthorized' },
        { status: HttpStatusCode.Unauthorized }
      );
    await db
      .insert(tournamentPlayersTable)
      .values({
        tournamentId: body.tournamentId,
        playerId: sql`(SELECT ${usersTable.playerId} FROM ${usersTable} WHERE ${usersTable.id} = ${user.id})`,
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
