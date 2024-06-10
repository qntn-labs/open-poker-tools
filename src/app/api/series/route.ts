import { db } from '@/db';
import { seriesTable } from '@/db/schema';
import { createSeriesSchema } from '@/lib/zod';
import { HttpStatusCode } from 'axios';
import { ZodError } from 'zod';

export const POST = async (req: Request) => {
  try {
    const body = await req.json();
    const { name, locationId } = createSeriesSchema.parse(body);
    const [series] = await db
      .insert(seriesTable)
      .values({ name, locationId })
      .returning({
        id: seriesTable.id,
        name: seriesTable.name,
        locationId: seriesTable.locationId,
      });
    return Response.json(series, {
      status: HttpStatusCode.Created,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return Response.json(
        {
          errors: error.errors.map((error) => ({
            message: error.message,
            path: error.path,
          })),
        },
        { status: HttpStatusCode.BadRequest }
      );
    }
    // TODO: Logger
    console.error(error);
    return Response.json(
      { error: 'Internal Server Error' },
      { status: HttpStatusCode.InternalServerError }
    );
  }
};
