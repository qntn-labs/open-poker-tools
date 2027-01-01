import { index, pgTable, text } from 'drizzle-orm/pg-core'
import { user } from './auth'
import { timestamps } from './common'

/** A browser that gets notifications. One person can have several. */
export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    endpoint: text('endpoint').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    ...timestamps,
  },
  (table) => [index('push_subscriptions_user_idx').on(table.userId)],
)
