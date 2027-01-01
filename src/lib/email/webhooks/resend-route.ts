import { Resend } from 'resend'

import { env } from '#/env'
import { logger } from '#/lib/logger'
import { handleResendWebhookEvent } from './resend'

const log = logger.child({ module: 'email.webhook.resend.route' })

const FAILURE_EVENTS = new Set([
  'email.bounced',
  'email.complained',
  'email.failed',
  'email.suppressed',
])

type ResendWebhookEvent = {
  type: string
  data: Record<string, unknown> & {
    email_id?: string
    to?: unknown
  }
}

export async function handleResendWebhookRequest({
  request,
}: {
  request: Request
}) {
  const body = await request.text()
  const svixId = request.headers.get('svix-id')
  const svixTimestamp = request.headers.get('svix-timestamp')
  const svixSignature = request.headers.get('svix-signature')

  if (!svixId || !svixTimestamp || !svixSignature) {
    log.warn('Missing Resend webhook Svix headers')
    return new Response('Missing webhook headers', { status: 400 })
  }

  const resend = new Resend(env.RESEND_API_KEY)
  let event: ResendWebhookEvent

  try {
    event = resend.webhooks.verify({
      payload: body,
      headers: {
        id: svixId,
        timestamp: svixTimestamp,
        signature: svixSignature,
      },
      webhookSecret: env.RESEND_WEBHOOK_SECRET,
    }) as unknown as ResendWebhookEvent
  } catch (error) {
    log.error(
      { err: error, svixId },
      'Resend webhook signature verification failed',
    )
    return new Response('Invalid signature', { status: 401 })
  }

  if (FAILURE_EVENTS.has(event.type)) {
    log.error(
      {
        svixId,
        eventType: event.type,
        providerMessageId: event.data.email_id,
        to: event.data.to,
        provider: 'resend',
      },
      'Resend webhook reported email delivery failure',
    )
  } else {
    log.debug(
      {
        svixId,
        eventType: event.type,
        providerMessageId: event.data.email_id,
        provider: 'resend',
      },
      'Resend webhook received',
    )
  }

  await handleResendWebhookEvent({
    webhookId: svixId,
    event,
  })

  return new Response('OK', { status: 200 })
}
