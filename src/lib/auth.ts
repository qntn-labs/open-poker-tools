import { db } from '@/db';
import { playersTable, usersTable } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { comparePasswords } from '@/lib/passwords';

export async function getUserIfValid(
  email: string,
  password: string
): Promise<null> {
  const [user] = await db
    .select({
      email: usersTable.email,
      password: usersTable.password,
      nickname: playersTable.nickname,
    })
    .from(usersTable)
    .innerJoin(playersTable, eq(usersTable.playerId, playersTable.id))
    .where(eq(usersTable.email, email));
  if (!user || !(await comparePasswords(password, user.password))) return null;
  return null;
}
