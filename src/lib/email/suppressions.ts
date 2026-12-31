import { inArray } from 'drizzle-orm'
import { db } from '#/db'
import { emailSuppressions } from '#/db/schema'
import type { EmailSuppressionReason } from './types'

const MAILBOX_PATTERN = /^(?<name>.+?)\s*<(?<email>[^>]+)>$/
type SourceDeliveryId = typeof emailSuppressions.$inferInsert.sourceDeliveryId

function normalizeEmailAddress(email: string) {
  return email.trim().toLowerCase()
}

export function parseMailbox(value: string) {
  const match = value.match(MAILBOX_PATTERN)

  if (!match) {
    return {
      name: '',
      email: value.trim(),
    }
  }

  return {
    name: (match[1] ?? '').trim().replace(/^"(.*)"$/, '$1'),
    email: (match[2] ?? '').trim(),
  }
}

export function getRecipientEmailAddress(recipient: string) {
  return normalizeEmailAddress(parseMailbox(recipient).email)
}

export async function getSuppressedRecipientEmails(recipients: string[]) {
  const emails = [...new Set(recipients.map(getRecipientEmailAddress))]

  if (emails.length === 0) {
    return new Set<string>()
  }

  const rows = await db
    .select({ email: emailSuppressions.email })
    .from(emailSuppressions)
    .where(inArray(emailSuppressions.email, emails))

  return new Set(rows.map((row) => normalizeEmailAddress(row.email)))
}

export async function suppressEmailAddress(input: {
  email: string
  reason: EmailSuppressionReason
  sourceDeliveryId?: SourceDeliveryId
  sourceProviderMessageId?: string | null
  metadata?: Record<string, unknown>
}) {
  const normalizedEmail = normalizeEmailAddress(input.email)
  const now = new Date()

  await db
    .insert(emailSuppressions)
    .values({
      email: normalizedEmail,
      reason: input.reason,
      sourceDeliveryId: input.sourceDeliveryId ?? null,
      sourceProviderMessageId: input.sourceProviderMessageId ?? null,
      metadata: input.metadata ?? null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: emailSuppressions.email,
      set: {
        reason: input.reason,
        sourceDeliveryId: input.sourceDeliveryId ?? null,
        sourceProviderMessageId: input.sourceProviderMessageId ?? null,
        metadata: input.metadata ?? null,
        updatedAt: now,
      },
    })
}
