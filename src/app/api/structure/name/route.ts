import { db } from '@/db';
import { structuresTable } from '@/db/schema';
import { count, eq } from 'drizzle-orm';

export const GET = async (req: Request) => {
  const name = new URL(req.url).searchParams.get('name');
  if (!name) {
    return new Response('Name is required', { status: 400 });
  }
  const [structureNameQuery] = await db
    .select({ count: count() })
    .from(structuresTable)
    .where(eq(structuresTable.name, name))
    .execute();
  return new Response(JSON.stringify({ exists: structureNameQuery.count > 0 }));
};
