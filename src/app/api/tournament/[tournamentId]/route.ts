import { db } from '@/db';
import { tournamentsTable } from '@/db/schema';
import { getUser } from '@/lib/auth';
import { HttpStatusCode } from 'axios';
import { eq } from 'drizzle-orm';

export const GET = async (
  req: Request,
  {
    params: { tournamentId },
  }: {
    params: { tournamentId: string };
  }
) => {
  try {
    const user = await getUser();

    if (!user) {
      return Response.json(
        { message: 'You must be logged in to view tournaments.' },
        { status: HttpStatusCode.Unauthorized }
      );
    }

    const [tournament] = await db
      .select()
      .from(tournamentsTable)
      .where(eq(tournamentsTable.id, parseInt(tournamentId)));

    if (!tournament) {
      return Response.json(
        { message: 'Tournament not found' },
        { status: HttpStatusCode.NotFound }
      );
    }

    return Response.json(tournament);
  } catch (e) {
    // TODO : Logger
    console.error(e);
    return Response.json(
      { message: 'An unknown error occured, please try again later.' },
      { status: HttpStatusCode.InternalServerError }
    );
  }
};
