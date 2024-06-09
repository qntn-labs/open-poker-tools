import { db } from '@/db';
import { locationsTable } from '@/db/schema';
import { createLocationSchema } from '@/lib/zod';
import { HttpStatusCode } from 'axios';
import { ZodError } from 'zod';

export const POST = async (req: Request) => {
  try {
    const body = await req.json();
    const { name, address, city, zip } = await createLocationSchema.parseAsync(
      body
    );
    const [location] = await db
      .insert(locationsTable)
      .values({ name, address, city: city || null, zip: zip || null })
      .returning()
      .execute();
    return Response.json(location, { status: HttpStatusCode.Created });
  } catch (error) {
    if (error instanceof ZodError) {
      return Response.json(
        {
          error: error.errors.map((err) => ({
            path: err.path,
            message: err.message,
          })),
        },
        { status: HttpStatusCode.BadRequest }
      );
    }
    return Response.json(
      { errors: ['An error occurred while creating the location'] },
      { status: HttpStatusCode.InternalServerError }
    );
  }
};
