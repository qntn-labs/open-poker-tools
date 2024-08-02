import { db } from '@/db';
import {
  playersTable,
  seriesPlayersTable,
  seriesTable,
  tournamentPlayersTable,
} from '@/db/schema';
import { HttpStatusCode } from 'axios';
import { ilike, asc, eq, notExists, and, inArray, exists } from 'drizzle-orm';
import { z } from 'zod';

export const GET = async (req: Request) => {
  try {
    const query = new URL(req.url).searchParams.get('query');
    const objectType = z
      .enum(['series', 'tournament'])
      .parse(new URL(req.url).searchParams.get('objectType'));
    const objectId = z.coerce
      .number()
      .nullable()
      .parse(new URL(req.url).searchParams.get('objectId'));
    const operator = z
      .enum(['in', 'notIn'])
      .nullable()
      .default('in')
      .parse(new URL(req.url).searchParams.get('operator'));

    //! Initial query
    let sql = db
      .select({
        id: playersTable.id,
        nickname: playersTable.nickname,
      })
      .from(playersTable);

    if (!objectType || !objectId)
      return Response.json(
        await sql
          .where(ilike(playersTable.nickname, `%${query}%`))
          .orderBy(asc(playersTable.nickname))
          .execute()
      );

    const whereClauses = [ilike(playersTable.nickname, `%${query}%`)];

    const fnExistsOrNot = operator === 'in' ? exists : notExists;
    switch (objectType) {
      case 'series':
        whereClauses.push(
          fnExistsOrNot(
            db
              .select({ playerId: seriesPlayersTable.playerId })
              .from(seriesPlayersTable)
              .where(
                and(
                  eq(seriesPlayersTable.playerId, playersTable.id),
                  eq(seriesPlayersTable.seriesId, objectId)
                )
              )
          )
        );
        break;
      case 'tournament':
        whereClauses.push(
          fnExistsOrNot(
            db
              .select({ playerId: tournamentPlayersTable.playerId })
              .from(tournamentPlayersTable)
              .where(
                and(
                  eq(tournamentPlayersTable.playerId, playersTable.id),
                  eq(tournamentPlayersTable.tournamentId, objectId)
                )
              )
          )
        );
        break;
      default:
        break;
    }

    //! Not removable conditions
    sql.where(and(...whereClauses)).orderBy(asc(playersTable.nickname));
    const locations = await sql.execute();
    return Response.json(locations);
  } catch (error) {
    return Response.json(
      { errors: ['An error occurred while fetching locations'] },
      { status: HttpStatusCode.InternalServerError }
    );
  }
};
