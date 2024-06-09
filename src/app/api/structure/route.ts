import { db } from '@/db';
import { levelsTable, structuresTable } from '@/db/schema';
import { createStructureSchema } from '@/lib/zod';
import { Level } from '@/types';
import { z } from 'zod';

export const POST = async (req: Request) => {
  try {
    const body = await req.json();
    const { name, levels } = await createStructureSchema.parseAsync(body);

    const [queryInsertStructure] = await db
      .insert(structuresTable)
      .values({
        name,
      })
      .returning({ id: structuresTable.id })
      .execute();

    await db
      .insert(levelsTable)
      .values(
        levels.map((level: Level, index: number) => ({
          structureId: queryInsertStructure.id,
          sb: level.isBreak ? 0 : level.sb,
          bb: level.isBreak ? 0 : level.bb,
          ante: level.isBreak ? 0 : level.ante,
          isBreak: level.isBreak,
          duration: level.duration,
          position: level.position ?? index,
        }))
      )
      .execute();
    return Response.json(
      {
        message: 'Structure created successfully',
        structureId: queryInsertStructure.id,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        {
          errors: error.errors.map((err) => ({
            path: err.path,
            message: err.message,
          })),
        },
        { status: 400 }
      );
    }
    // TODO: Logger
    console.error(error);
    return Response.json(
      {
        errors: [
          'An error occurred while creating the structure, please try again later.',
        ],
      },
      { status: 500 }
    );
  }
};
