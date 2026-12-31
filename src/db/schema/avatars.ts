import { customType, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { user } from './auth'

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' })

/**
 * Profile pictures. The browser shrinks them to about 10 KB, so the database
 * holds them and the app needs no file storage.
 */
export const avatars = pgTable('avatars', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  jpeg: bytea('jpeg').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
})
