import { and, eq } from 'drizzle-orm'
import { db } from '#/db'
import { emailDeliveries, emailDeliveryEvents } from '#/db/schema'
import { logger } from '#/lib/logger'
import { suppressEmailAddress } from '../suppressions'
import type { EmailDeliveryStatus, EmailSuppressionReason } from '../types'

const log = logger.child({ module: 'email.webhook.resend' })

type ResendWebhookEvent = {
  type: string
  data: Record<string, unknown> & {
    email_id?: string
    to?: unknown
  }
}

const RESEND_EVENT_STATUS: Partial<Record<string, EmailDeliveryStatus>> = {
  'email.sent': 'sent',
  'email.delivered': 'delivered',
  'email.bounced': 'bounced',
  'email.complained': 'complained',
  'email.failed': 'failed',
  'email.suppressed': 'suppressed',
}

const RESEND_SUPPRESSION_REASON: Partial<
  Record<string, EmailSuppressionReason>
> = {
  'email.bounced': 'bounced',
  'email.complained': 'complained',
  'email.suppressed': 'suppressed',
}

function getRecipients(value: unknown) {
  if (Array.isArray(value)) {
    return value.filter(
      (recipient): recipient is string => typeof recipient === 'string',
    )
  }

  if (typeof value === 'string') {
    return [value]
  }

  return []
}

export async function handleResendWebhookEvent(input: {
  webhookId: string
  event: ResendWebhookEvent
}) {
  const providerMessageId = input.event.data.email_id
  const delivery = providerMessageId
    ? await db
        .select()
        .from(emailDeliveries)
        .where(
          and(
            eq(emailDeliveries.provider, 'resend'),
            eq(emailDeliveries.providerMessageId, providerMessageId),
          ),
        )
        .limit(1)
        .then((rows) => rows[0])
    : undefined

  if (!providerMessageId || !delivery) {
    log.info(
      {
        webhookId: input.webhookId,
        eventType: input.event.type,
        providerMessageId,
        provider: 'resend',
      },
      'Foreign or unknown Resend webhook ignored',
    )
    return { status: 'ignored' as const }
  }

  const existing = await db
    .select({ id: emailDeliveryEvents.id })
    .from(emailDeliveryEvents)
    .where(eq(emailDeliveryEvents.webhookId, input.webhookId))
    .limit(1)
    .then((rows) => rows[0])

  if (existing) {
    log.info(
      { webhookId: input.webhookId, eventType: input.event.type },
      'Duplicate Resend webhook skipped',
    )
    return { status: 'duplicate' as const }
  }

  const eventRows = await db
    .insert(emailDeliveryEvents)
    .values({
      deliveryId: delivery.id,
      provider: 'resend',
      providerMessageId,
      webhookId: input.webhookId,
      eventType: input.event.type,
      payload: input.event.data,
    })
    .returning()

  const nextStatus = RESEND_EVENT_STATUS[input.event.type]

  if (nextStatus) {
    const now = new Date()

    await db
      .update(emailDeliveries)
      .set({
        status: nextStatus,
        deliveredAt: nextStatus === 'delivered' ? now : undefined,
        terminalAt:
          nextStatus === 'bounced' ||
          nextStatus === 'complained' ||
          nextStatus === 'suppressed' ||
          nextStatus === 'failed'
            ? now
            : undefined,
        updatedAt: now,
      })
      .where(eq(emailDeliveries.id, delivery.id))
  }

  const suppressionReason = RESEND_SUPPRESSION_REASON[input.event.type]

  if (suppressionReason) {
    const recipients = getRecipients(input.event.data.to)

    await Promise.all(
      recipients.map((recipient) =>
        suppressEmailAddress({
          email: recipient,
          reason: suppressionReason,
          sourceDeliveryId: delivery.id,
          sourceProviderMessageId: providerMessageId,
          metadata: {
            webhookEventType: input.event.type,
            webhookId: input.webhookId,
          },
        }),
      ),
    )
  }

  log.info(
    {
      webhookId: input.webhookId,
      eventId: eventRows[0]?.id,
      eventType: input.event.type,
      deliveryId: delivery.id,
      providerMessageId,
      provider: 'resend',
    },
    'Resend webhook recorded',
  )

  return { status: 'recorded' as const, eventId: eventRows[0]?.id }
}
