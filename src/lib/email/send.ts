import { eq } from 'drizzle-orm'
import { db } from '#/db'
import { emailDeliveries } from '#/db/schema'
import { env } from '#/env'
import { logger } from '#/lib/logger'
import { resendEmailProvider } from './providers/resend'
import {
  getRecipientEmailAddress,
  getSuppressedRecipientEmails,
  parseMailbox,
} from './suppressions'
import type { EmailDeliveryStatus, SendEmailParams } from './types'

const log = logger.child({ module: 'email' })

type EmailDeliveryId = typeof emailDeliveries.$inferSelect.id

function normalizeRecipients(to: string | string[]) {
  return Array.isArray(to) ? to : [to]
}

function rewriteEmailDomain(email: string, safeDomain: string) {
  const localPart = email.trim().split('@')[0]
  return `${localPart}@${safeDomain}`
}

function rewriteRecipientDomain(recipient: string, safeDomain: string) {
  const { name, email } = parseMailbox(recipient)
  const rewritten = rewriteEmailDomain(email, safeDomain)
  return name ? `${name} <${rewritten}>` : rewritten
}

function resolveDevelopmentRecipients(recipients: string[]) {
  if (
    env.EMAIL_DELIVERY === 'resend' &&
    process.env.NODE_ENV !== 'development'
  ) {
    return {
      recipients,
      originalRecipients: undefined,
      overridden: false,
      blocked: false,
    } as const
  }

  if (env.EMAIL_DELIVERY === 'log' || !env.DEV_EMAIL_OVERRIDE_TO) {
    return {
      recipients: [],
      originalRecipients: recipients,
      overridden: false,
      blocked: true,
    } as const
  }

  const safeDomain =
    parseMailbox(env.DEV_EMAIL_OVERRIDE_TO).email.split('@')[1] ?? ''
  const rewrittenRecipients = [
    ...new Set(
      recipients.map((recipient) =>
        rewriteRecipientDomain(recipient, safeDomain),
      ),
    ),
  ]

  return {
    recipients: rewrittenRecipients,
    originalRecipients: recipients,
    overridden: true,
    blocked: false,
  } as const
}

function splitRecipientsBySuppression(
  recipients: string[],
  suppressed: Set<string>,
) {
  const allowed: string[] = []
  const blocked: string[] = []

  for (const recipient of recipients) {
    if (suppressed.has(getRecipientEmailAddress(recipient))) {
      blocked.push(recipient)
    } else {
      allowed.push(recipient)
    }
  }

  return { allowed, blocked }
}

async function createDelivery(input: {
  params: SendEmailParams
  from: string
  replyTo?: string
  toRecipients: string[]
  blockedRecipients: string[]
  status: EmailDeliveryStatus
  errorMessage?: string | null
  terminalAt?: Date | null
}) {
  const rows = await db
    .insert(emailDeliveries)
    .values({
      provider: 'resend',
      from: input.from,
      replyTo: input.replyTo ?? null,
      toRecipients: input.toRecipients,
      blockedRecipients: input.blockedRecipients,
      subject: input.params.subject,
      status: input.status,
      errorMessage: input.errorMessage ?? null,
      metadata: input.params.metadata ?? null,
      terminalAt: input.terminalAt ?? null,
      updatedAt: new Date(),
    })
    .returning()

  const delivery = rows[0]

  if (!delivery) {
    throw new Error('Failed to create email delivery record')
  }

  return delivery
}

async function updateDelivery(input: {
  deliveryId: EmailDeliveryId
  status: EmailDeliveryStatus
  providerMessageId?: string | null
  errorMessage?: string | null
  sentAt?: Date | null
  deliveredAt?: Date | null
  terminalAt?: Date | null
}) {
  await db
    .update(emailDeliveries)
    .set({
      status: input.status,
      providerMessageId: input.providerMessageId,
      errorMessage: input.errorMessage,
      sentAt: input.sentAt ?? undefined,
      deliveredAt: input.deliveredAt ?? undefined,
      terminalAt: input.terminalAt ?? undefined,
      updatedAt: new Date(),
    })
    .where(eq(emailDeliveries.id, input.deliveryId))
}

export async function sendEmail(params: SendEmailParams) {
  const intendedRecipients = normalizeRecipients(params.to)
  const from = params.from ?? env.EMAIL_FROM
  const replyTo = params.replyTo ?? env.EMAIL_REPLY_TO
  const suppressed = await getSuppressedRecipientEmails(intendedRecipients)
  const { allowed, blocked } = splitRecipientsBySuppression(
    intendedRecipients,
    suppressed,
  )

  if (allowed.length === 0) {
    const delivery = await createDelivery({
      params,
      from,
      replyTo,
      toRecipients: intendedRecipients,
      blockedRecipients: blocked,
      status: 'suppressed_blocked',
      errorMessage: 'All recipients are suppressed',
      terminalAt: new Date(),
    })

    log.warn(
      {
        deliveryId: delivery.id,
        recipientCount: intendedRecipients.length,
        blockedRecipientCount: blocked.length,
        subject: params.subject,
        provider: 'resend',
      },
      'Email not sent because all recipients are suppressed',
    )

    return {
      status: 'suppressed_blocked',
      deliveryId: delivery.id,
      originalTo: intendedRecipients,
      blockedRecipients: blocked,
    } as const
  }

  const deliveryRecipients = resolveDevelopmentRecipients(allowed)

  if (deliveryRecipients.blocked) {
    const delivery = await createDelivery({
      params,
      from,
      replyTo,
      toRecipients: intendedRecipients,
      blockedRecipients: blocked,
      status: 'blocked_dev',
      errorMessage:
        'Not sent: EMAIL_DELIVERY is log, or DEV_EMAIL_OVERRIDE_TO is missing',
      terminalAt: new Date(),
    })

    log.warn(
      {
        deliveryId: delivery.id,
        recipientCount: intendedRecipients.length,
        allowedRecipientCount: allowed.length,
        blockedRecipientCount: blocked.length,
        subject: params.subject,
        provider: 'resend',
      },
      'Email not sent: EMAIL_DELIVERY is log, or DEV_EMAIL_OVERRIDE_TO is missing',
    )
    // The text holds sign-in links, so it is only ever printed in development.
    if (process.env.NODE_ENV === 'development') log.info(`\n${params.text}`)

    return {
      status: 'blocked_dev',
      deliveryId: delivery.id,
      originalTo: intendedRecipients,
      blockedRecipients: blocked,
    } as const
  }

  const delivery = await createDelivery({
    params,
    from,
    replyTo,
    toRecipients: intendedRecipients,
    blockedRecipients: blocked,
    status: 'pending',
  })

  log.info(
    {
      deliveryId: delivery.id,
      recipientCount: deliveryRecipients.recipients.length,
      originalRecipientCount: intendedRecipients.length,
      blockedRecipientCount: blocked.length,
      subject: params.subject,
      provider: 'resend',
    },
    'Sending email',
  )

  if (deliveryRecipients.overridden) {
    log.info(
      {
        deliveryId: delivery.id,
        to: deliveryRecipients.recipients,
        originalTo: deliveryRecipients.originalRecipients,
        provider: 'resend',
      },
      'Email recipients rerouted for development',
    )
  }

  try {
    const result = await resendEmailProvider.send({
      from,
      to: deliveryRecipients.recipients,
      subject: params.subject,
      html: params.html,
      text: params.text,
      replyTo,
    })

    await updateDelivery({
      deliveryId: delivery.id,
      status: 'sent',
      providerMessageId: result.providerMessageId,
      errorMessage: null,
      sentAt: new Date(),
    })

    log.info(
      {
        deliveryId: delivery.id,
        provider: result.provider,
        providerMessageId: result.providerMessageId,
        recipientCount: deliveryRecipients.recipients.length,
        blockedRecipientCount: blocked.length,
        subject: params.subject,
      },
      'Email sent',
    )

    return {
      status: 'sent',
      provider: result.provider,
      deliveryId: delivery.id,
      providerMessageId: result.providerMessageId,
      to: deliveryRecipients.recipients,
      originalTo: deliveryRecipients.originalRecipients,
      blockedRecipients: blocked,
    } as const
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to send email'

    await updateDelivery({
      deliveryId: delivery.id,
      status: 'failed',
      errorMessage: message,
      terminalAt: new Date(),
    })

    log.error(
      {
        err: error,
        deliveryId: delivery.id,
        recipientCount: deliveryRecipients.recipients.length,
        blockedRecipientCount: blocked.length,
        subject: params.subject,
        provider: 'resend',
      },
      'Email provider failed',
    )

    throw error
  }
}
