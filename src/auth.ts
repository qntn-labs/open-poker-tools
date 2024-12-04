import { Lucia } from 'lucia';

import { db } from '@/db';
import { sessionTable, usersTable } from '@/db/schema';
import { DrizzlePostgreSQLAdapter } from '@lucia-auth/adapter-drizzle';

import { Role } from '@/types';

const adapter = new DrizzlePostgreSQLAdapter(db, sessionTable, usersTable);

export const lucia = new Lucia(adapter, {
  sessionCookie: {
    expires: false,
    attributes: {
      secure: process.env.NODE_ENV === 'production',
    },
  },
  getUserAttributes: (attributes) => {
    return {
      // attributes has the type of DatabaseUserAttributes
      userId: attributes.userId,
      playerId: attributes.playerId,
      username: attributes.email,
      role: attributes.role,
    };
  },
  getSessionAttributes: (attributes) => {
    return {
      userId: attributes.userId,
      playerId: attributes.playerId,
      email: attributes.email,
      role: attributes.role,
    };
  },
});

// ! IMPORTANT !
declare module 'lucia' {
  interface Register {
    Lucia: typeof lucia;
    UserId: number;
    DatabaseUserAttributes: DatabaseUserAttributes;
    DatabaseSessionAttributes: DatabaseSessionAttributes;
  }
}

interface DatabaseUserAttributes {
  userId: number;
  playerId: number;
  email: string;
  role: Role;
}

interface DatabaseSessionAttributes extends DatabaseUserAttributes {}
