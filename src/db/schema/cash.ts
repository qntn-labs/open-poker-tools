import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'
import { MOVE_KINDS } from '#/lib/cash/cash'
import { user } from './auth'
import { timestamps } from './common'
import { clubs } from './tournaments'

export const cashMoveEnum = pgEnum('cash_move', MOVE_KINDS)

/** An evening of playing for money, without places or a clock. */
export const cashGames = pgTable(
  'cash_games',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clubId: uuid('club_id')
      .notNull()
      .references(() => clubs.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** As people say it, such as "1/2". */
    stakes: text('stakes'),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    currency: text('currency').notNull(),
    /** What people usually buy in for. Any other amount is fine. */
    buyInCents: integer('buy_in_cents').notNull(),
    /** Only once the money adds up. */
    endedAt: timestamp('ended_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [index('cash_games_club_idx').on(table.clubId)],
)

export const cashPlayers = pgTable(
  'cash_players',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cashGameId: uuid('cash_game_id')
      .notNull()
      .references(() => cashGames.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
    guestName: text('guest_name'),
    ...timestamps,
  },
  (table) => [
    unique('cash_players_user_unique').on(table.cashGameId, table.userId),
    index('cash_players_user_idx').on(table.userId),
    check(
      'cash_players_user_or_guest',
      sql`num_nonnulls(${table.userId}, ${table.guestName}) = 1`,
    ),
  ],
)

/** Money for chips, and chips for money. What someone is ahead follows. */
export const cashMoves = pgTable(
  'cash_moves',
  {
    /** Also the order in which they happened. */
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    playerId: uuid('player_id')
      .notNull()
      .references(() => cashPlayers.id, { onDelete: 'cascade' }),
    kind: cashMoveEnum('kind').notNull(),
    cents: integer('cents').notNull(),
    ...timestamps,
  },
  (table) => [
    index('cash_moves_player_idx').on(table.playerId),
    check('cash_moves_not_negative', sql`${table.cents} >= 0`),
  ],
)
