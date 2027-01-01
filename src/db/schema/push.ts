import { index, pgEnum, pgTable, primaryKey, text } from 'drizzle-orm/pg-core'
import { ALERTS } from '#/lib/notifications/alerts'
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

export const alertEnum = pgEnum('alert', ALERTS)

/** What someone does not want to hear about. */
export const mutedAlerts = pgTable(
  'muted_alerts',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    alert: alertEnum('alert').notNull(),
    ...timestamps,
  },
  (table) => [primaryKey({ columns: [table.userId, table.alert] })],
)
