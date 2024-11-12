import { Lucia } from 'lucia';

import { db } from '@/db';
import { DrizzlePostgreSQLAdapter } from '@lucia-auth/adapter-drizzle';

import { sessionTable, usersTable } from './db/schema';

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
    };
  },
  getSessionAttributes: (attributes) => {
    return {
      userId: attributes.userId,
      playerId: attributes.playerId,
      email: attributes.email,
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
}

interface DatabaseSessionAttributes extends DatabaseUserAttributes {}
