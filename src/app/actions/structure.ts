'use server';

import { db } from '@/db';
import { levelsTable, structuresTable } from '@/db/schema';
import { Structure } from '@/types';
import { eq } from 'drizzle-orm';

export async function getStructureData(
  structureId: number
): Promise<Structure | null> {
  const structure = await db
    .select({
      id: structuresTable.id,
      name: structuresTable.name,
      position: levelsTable.position,
      sb: levelsTable.sb,
      bb: levelsTable.bb,
      ante: levelsTable.ante,
      isBreak: levelsTable.isBreak,
      duration: levelsTable.duration,
    })
    .from(structuresTable)
    .innerJoin(levelsTable, eq(structuresTable.id, levelsTable.structureId))
    .where(eq(structuresTable.id, structureId))
    .orderBy(levelsTable.position)
    .execute();
  if (!structure.length) {
    return null;
  }
  return {
    id: structure[0].id,
    name: structure[0].name,
    levels: structure.map((level) => ({
      position: level.position,
      id: level.id,
      sb: level.sb,
      bb: level.bb,
      ante: level.ante,
      isBreak: level.isBreak,
      duration: level.duration,
    })),
  };
}
