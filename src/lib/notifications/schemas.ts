import { z } from 'zod'
import { ALERTS } from './alerts'

/** The server only ever posts to Discord itself, never to a pasted address. */
const DISCORD_WEBHOOK =
  /^https:\/\/(?:(?:ptb|canary)\.)?discord\.com\/api\/webhooks\/\d+\/[\w-]+$/

export const discordWebhookSchema = z
  .string()
  .trim()
  .transform((value) => value || null)
  .refine((value) => value === null || DISCORD_WEBHOOK.test(value), {
    message: 'Paste the webhook address from Discord',
  })

/** The push services of Chrome, Firefox, Safari and Edge. */
const PUSH_HOSTS =
  /^(?:fcm\.googleapis\.com|(?:[\w-]+\.)*push\.services\.mozilla\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)*notify\.windows\.com)$/

export const subscriptionSchema = z.object({
  endpoint: z
    .url({ protocol: /^https$/, hostname: PUSH_HOSTS })
    .max(1000)
    .refine((value) => new URL(value).port === '', 'Unknown push service'),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
})

export const alertSchema = z.object({ alert: z.enum(ALERTS), on: z.boolean() })
