import { HttpStatusCode } from 'axios';
import { sql } from 'drizzle-orm';
import { ZodError } from 'zod';

import { db } from '@/db';
import {
  seriesPlayersTable,
  tournamentPlayersTable,
  tournamentsTable,
} from '@/db/schema';
import { getUser } from '@/lib/auth';
import { createTournamentSchema } from '@/lib/zod';

export const POST = async (req: Request, res: Response) => {
  try {
    const user = await getUser();

    if (!user) {
      return Response.json(
        { message: 'You must be logged in to create a tournament.' },
        { status: HttpStatusCode.Unauthorized }
      );
    }

    const rawBody = await req.json();
    const body = createTournamentSchema.parse(rawBody);
    const [createdTournament] = await db
      .insert(tournamentsTable)
      .values({
        name: body.name,
        date: body.date,
        buyIn: body.buyIn,
        knockout: body.knockout,
        progressiveKo: body.progressiveKo,
        knockoutBounty: body.knockoutBounty,
        canReentry: body.canReentry,
        reentryEnd: body.reentryEnd,
        canLateReg: body.canLateReg,
        lateRegEnd: body.lateRegEnd,
        tableSize: body.tableSize,
        minTableSize: body.minTableSize,
        finalTableSize: body.finalTableSize,
        maxPlayers: body.maxPlayers,
        seriesId: body.seriesId,
        structureId: body.structureId,
        startingStack: body.startingStack,
        variant: body.variant,
        locationId: null, // TODO : Allow location in tournament creation
      })
      .returning({ id: tournamentsTable.id });

    await db.insert(tournamentPlayersTable).values({
      tournamentId: createdTournament.id,
      playerId: user.playerId,
      isModerator: true,
    });

    if (body.seriesId) {
      // Add all players from the series to the tournament (except the current user)
      await db.execute(sql`INSERT INTO ${tournamentPlayersTable}
            (${tournamentPlayersTable.tournamentId}, ${tournamentPlayersTable.playerId}, ${tournamentPlayersTable.isModerator})
          SELECT ${createdTournament.id}, ${seriesPlayersTable.playerId}, ${seriesPlayersTable.isModerator}
          FROM ${seriesPlayersTable}
          WHERE ${seriesPlayersTable.seriesId} = ${body.seriesId}
          AND ${seriesPlayersTable.playerId} != ${user.playerId}`);
    }

    return Response.json({ tournamentId: createdTournament.id });
  } catch (e) {
    if (e instanceof ZodError) {
      return Response.json(
        { errors: e.errors },
        { status: HttpStatusCode.BadRequest }
      );
    }
    // TODO : Logger
    console.error(e);
    return Response.json(
      { message: 'An unknown error occured, please try again later.' },
      { status: HttpStatusCode.InternalServerError }
    );
  }
};
