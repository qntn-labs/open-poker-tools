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
      id: attributes.id,
      playerId: attributes.playerId,
      username: attributes.email,
      nickname: attributes.nickname,
    };
  },
  getSessionAttributes: (attributes) => {
    return {
      id: attributes.id,
      playerId: attributes.playerId,
      email: attributes.email,
      nickname: attributes.nickname,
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
  id: number;
  playerId: number;
  email: string;
  nickname: string;
}

interface DatabaseSessionAttributes extends DatabaseUserAttributes {}
