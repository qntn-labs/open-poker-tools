import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

import {
  EMAIL_DELIVERY_STATUSES,
  EMAIL_PROVIDERS,
  EMAIL_SUPPRESSION_REASONS,
} from '#/lib/enums/email'
import { timestamps } from './common'

export const emailProviderEnum = pgEnum('email_provider', EMAIL_PROVIDERS)

export const emailDeliveryStatusEnum = pgEnum(
  'email_delivery_status',
  EMAIL_DELIVERY_STATUSES,
)

export const emailSuppressionReasonEnum = pgEnum(
  'email_suppression_reason',
  EMAIL_SUPPRESSION_REASONS,
)

export const emailDeliveries = pgTable(
  'email_deliveries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    provider: emailProviderEnum('provider').notNull().default('resend'),
    providerMessageId: text('provider_message_id'),
    from: varchar('from_mailbox', { length: 500 }).notNull(),
    replyTo: varchar('reply_to_mailbox', { length: 500 }),
    toRecipients: jsonb('to_recipients').$type<string[]>().notNull(),
    blockedRecipients: jsonb('blocked_recipients').$type<string[]>().notNull(),
    subject: varchar('subject', { length: 500 }).notNull(),
    status: emailDeliveryStatusEnum('status').notNull().default('pending'),
    errorMessage: text('error_message'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    terminalAt: timestamp('terminal_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index('email_deliveries_status_idx').on(table.status, table.createdAt),
    index('email_deliveries_provider_message_idx').on(table.providerMessageId),
  ],
)

export const emailDeliveryEvents = pgTable(
  'email_delivery_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    deliveryId: uuid('delivery_id').references(() => emailDeliveries.id, {
      onDelete: 'cascade',
    }),
    provider: emailProviderEnum('provider'),
    providerMessageId: text('provider_message_id'),
    webhookId: varchar('webhook_id', { length: 255 }).unique(),
    eventType: varchar('event_type', { length: 100 }).notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (table) => [
    index('email_delivery_events_delivery_idx').on(
      table.deliveryId,
      table.createdAt,
    ),
    index('email_delivery_events_provider_message_idx').on(
      table.providerMessageId,
    ),
    index('email_delivery_events_webhook_idx').on(table.webhookId),
  ],
)

export const emailSuppressions = pgTable(
  'email_suppressions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: varchar('email', { length: 320 }).notNull().unique(),
    reason: emailSuppressionReasonEnum('reason').notNull(),
    sourceDeliveryId: uuid('source_delivery_id').references(
      () => emailDeliveries.id,
      {
        onDelete: 'set null',
      },
    ),
    sourceProviderMessageId: text('source_provider_message_id'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (table) => [
    index('email_suppressions_reason_idx').on(table.reason, table.createdAt),
  ],
)
