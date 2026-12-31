export type {
  EmailDeliveryStatus,
  EmailProvider,
  EmailSuppressionReason,
} from '#/lib/enums/email'

export type SendEmailParams = {
  to: string | string[]
  subject: string
  html: string
  text: string
  from?: string
  replyTo?: string
  metadata?: Record<string, unknown>
}
