import { boolean, index, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import type { Hand } from '#/lib/hands/engine'
import { user } from './auth'
import { timestamps } from './common'

/** A recorded poker hand. Who won and the pots are worked out from it. */
export const hands = pgTable(
  'hands',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    note: text('note'),
    hand: jsonb('hand').$type<Hand>().notNull(),
    /** Anyone with the link can watch it. Otherwise only the owner. */
    shared: boolean('shared').notNull().default(false),
    ...timestamps,
  },
  (table) => [index('hands_owner_idx').on(table.ownerId, table.createdAt)],
)
