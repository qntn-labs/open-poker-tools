import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  pgEnum,
  boolean,
  primaryKey,
} from 'drizzle-orm/pg-core';

// Table of players, a player is someone who can participate in a tournament
export const playersTable = pgTable('player', {
  id: serial('id').primaryKey(),
  nickname: text('nickname').notNull().unique(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
  updatedAt: timestamp('updated_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
});
export type InsertPlayer = typeof playersTable.$inferInsert;
export type SelectPlayer = typeof playersTable.$inferSelect;

// Table of users, a user is someone who can log in to the application, a user can be linked to a player
export const roleEnum = pgEnum('role', ['user', 'admin']);
export const usersTable = pgTable('user', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  password: text('password').notNull(),
  role: roleEnum('role').notNull().default('user'),
  playerId: integer('player_id').references(() => playersTable.id),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
  updatedAt: timestamp('updated_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
});
export type InsertUser = typeof usersTable.$inferInsert;
export type SelectUser = typeof usersTable.$inferSelect;

export const sessionTable = pgTable('session', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => usersTable.id),
  expiresAt: timestamp('expires_at', {
    withTimezone: true,
    mode: 'date',
  }).notNull(),
});
export type InsertSession = typeof sessionTable.$inferInsert;
export type SelectSession = typeof sessionTable.$inferSelect;

// Table of locations, a location is a place where a tournament can be held
export const locationsTable = pgTable('location', {
  id: serial('id').primaryKey(),
  name: text('name').unique(),
  address: text('address'),
  city: text('city'),
  state: text('state'),
  zip: text('zip'),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
  updatedAt: timestamp('updated_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
});
export type InsertLocation = typeof locationsTable.$inferInsert;
export type SelectLocation = typeof locationsTable.$inferSelect;

// Table of levels
export const levelsTable = pgTable('level', {
  id: serial('id').primaryKey(),
  sb: integer('sb').notNull(),
  bb: integer('bb').notNull(),
  ante: integer('ante').notNull(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
  updatedAt: timestamp('updated_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
});
export type InsertLevel = typeof levelsTable.$inferInsert;
export type SelectLevel = typeof levelsTable.$inferSelect;

// Table of structures, a structure is a group of levels
export const structuresTable = pgTable('structure', {
  id: serial('id').primaryKey(),
  name: text('name').unique(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
  updatedAt: timestamp('updated_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
});
export type InsertStructure = typeof structuresTable.$inferInsert;
export type SelectStructure = typeof structuresTable.$inferSelect;

// Table of levels for a structure, a structure can have multiple levels, we consider that a level can be used multiple times in the same structure
export const structuresLevelsTable = pgTable(
  'structure_level',
  {
    structureId: integer('structure_id')
      .notNull()
      .references(() => structuresTable.id),
    levelId: integer('level_id')
      .notNull()
      .references(() => levelsTable.id),
    position: integer('position').notNull(),
    duration: integer('duration').notNull(),
    createdAt: timestamp('created_at', {
      withTimezone: true,
      mode: 'date',
    }).defaultNow(),
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
      mode: 'date',
    }).defaultNow(),
  },
  (table) => {
    return {
      pk: primaryKey({
        columns: [table.structureId, table.levelId, table.position],
      }),
    };
  }
);
export type InsertStructureLevel = typeof structuresLevelsTable.$inferInsert;
export type SelectStructureLevel = typeof structuresLevelsTable.$inferSelect;

// Series table, a series is a group of tournaments
export const seriesTable = pgTable('series', {
  id: serial('id').primaryKey(),
  name: text('name').unique(),
  locationId: integer('location_id').references(() => locationsTable.id),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
  updatedAt: timestamp('updated_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
});
export type InsertSeries = typeof seriesTable.$inferInsert;
export type SelectSeries = typeof seriesTable.$inferSelect;

// Table of players list of a series
export const seriesPlayersTable = pgTable(
  'series_player',
  {
    seriesId: integer('series_id')
      .notNull()
      .references(() => seriesTable.id),
    playerId: integer('player_id')
      .notNull()
      .references(() => playersTable.id),
    createdAt: timestamp('created_at', {
      withTimezone: true,
      mode: 'date',
    }).defaultNow(),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.seriesId, table.playerId] }),
    };
  }
);
export type InsertSeriesPlayer = typeof seriesPlayersTable.$inferInsert;
export type SelectSeriesPlayer = typeof seriesPlayersTable.$inferSelect;

export const tournamentsTable = pgTable('tournament', {
  id: serial('id').primaryKey(),
  name: text('name').unique(),
  date: timestamp('date', { withTimezone: true, mode: 'date' }).notNull(),
  startTime: timestamp('start_time', { withTimezone: true, mode: 'date' }),
  endTime: timestamp('end_time', { withTimezone: true, mode: 'date' }),
  buyIn: integer('buy_in'),
  knockout: boolean('knockout').notNull().default(false),
  progressiveKo: boolean('progressive_ko').notNull().default(false),
  knockoutBounty: integer('knockout_bounty').default(0),
  canReentry: boolean('can_reentry').notNull().default(false),
  reentryEnd: integer('reentry_end').default(4), // Number of levels
  canLateReg: boolean('can_late_reg').notNull().default(true),
  lateRegEnd: integer('late_reg_end').default(4), // Number of levels
  tableSize: integer('table_size').notNull().default(9),
  minTableSize: integer('min_table_size').notNull().default(3),
  maxPlayers: integer('max_players'),
  variant: text('variant').notNull().default('holdem'),
  startingStack: integer('starting_stack').notNull().default(10_000),
  finalTableSize: integer('final_table_size').notNull().default(9),
  seriesId: integer('series_id').references(() => seriesTable.id),
  locationId: integer('location_id').references(() => locationsTable.id),
  structureId: integer('structure_id')
    .notNull()
    .references(() => structuresTable.id),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
  updatedAt: timestamp('updated_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
});
export type InsertTournament = typeof tournamentsTable.$inferInsert;
export type SelectTournament = typeof tournamentsTable.$inferSelect;

export const tournamentModeratorsTable = pgTable('tournament_moderator', {
  tournamentId: integer('tournament_id')
    .primaryKey()
    .references(() => tournamentsTable.id),
  userId: integer('user_id').references(() => usersTable.id),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
});

// Table of players list of a tournament
export const tournamentPlayersTable = pgTable(
  'tournament_player',
  {
    tournamentId: integer('tournament_id')
      .notNull()
      .references(() => tournamentsTable.id),
    playerId: integer('player_id')
      .notNull()
      .references(() => playersTable.id),
    createdAt: timestamp('created_at', {
      withTimezone: true,
      mode: 'date',
    }).defaultNow(),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.tournamentId, table.playerId] }),
    };
  }
);
export type InsertTournamentPlayer = typeof tournamentPlayersTable.$inferInsert;
export type SelectTournamentPlayer = typeof tournamentPlayersTable.$inferSelect;

export const tournamentRankingsTable = pgTable(
  'tournament_ranking',
  {
    tournamentId: integer('tournament_id')
      .notNull()
      .references(() => tournamentsTable.id),
    playerId: integer('player_id')
      .notNull()
      .references(() => playersTable.id),
    position: integer('position'),
    prize: integer('prize'),
    bounty: integer('bounty'),
    koCount: integer('ko_count'),
    createdAt: timestamp('created_at', {
      withTimezone: true,
      mode: 'date',
    }).defaultNow(),
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
      mode: 'date',
    }).defaultNow(),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.tournamentId, table.playerId] }),
    };
  }
);
export type InsertTournamentRanking =
  typeof tournamentRankingsTable.$inferInsert;
export type SelectTournamentRanking =
  typeof tournamentRankingsTable.$inferSelect;

const tournamentPrizesTable = pgTable(
  'tournament_prize',
  {
    tournamentId: integer('tournament_id')
      .notNull()
      .references(() => tournamentsTable.id),
    position: integer('position').notNull(),
    prize: integer('prize').notNull(),
    createdAt: timestamp('created_at', {
      withTimezone: true,
      mode: 'date',
    }).defaultNow(),
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
      mode: 'date',
    }).defaultNow(),
  },
  (table) => {
    return {
      pk: primaryKey({ columns: [table.tournamentId, table.position] }),
    };
  }
);
export type InsertTournamentPrize = typeof tournamentPrizesTable.$inferInsert;
export type SelectTournamentPrize = typeof tournamentPrizesTable.$inferSelect;

// Table of events, an event is an action that happened in a tournament
export const eventsTable = pgTable('event', {
  id: serial('id').primaryKey(),
  tournamentId: integer('tournament_id')
    .notNull()
    .references(() => tournamentsTable.id),
  type: text('type').notNull(),
  playerId: integer('player_id').references(() => playersTable.id),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'date',
  }).defaultNow(),
});
export type InsertEvent = typeof eventsTable.$inferInsert;
export type SelectEvent = typeof eventsTable.$inferSelect;
