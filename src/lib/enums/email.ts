export const EMAIL_PROVIDERS = ['resend'] as const

export type EmailProvider = (typeof EMAIL_PROVIDERS)[number]

export const EMAIL_DELIVERY_STATUSES = [
  'pending',
  'sent',
  'delivered',
  'failed',
  'bounced',
  'complained',
  'suppressed',
  'blocked_dev',
  'suppressed_blocked',
] as const

export type EmailDeliveryStatus = (typeof EMAIL_DELIVERY_STATUSES)[number]

export const EMAIL_SUPPRESSION_REASONS = [
  'bounced',
  'complained',
  'suppressed',
] as const

export type EmailSuppressionReason = (typeof EMAIL_SUPPRESSION_REASONS)[number]
