import '@tanstack/react-start/server-only'
import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

const sendsEmail = (process.env.EMAIL_DELIVERY ?? 'resend') === 'resend'

/** Required when email really goes out, optional when it is only logged. */
const requiredForResend = sendsEmail
  ? z.string().min(1)
  : z.string().default('unset')

export const env = createEnv({
  server: {
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    EMAIL_DELIVERY: z.enum(['resend', 'log']).default('resend'),
    EMAIL_FROM: requiredForResend,
    EMAIL_REPLY_TO: z.string().min(1).optional(),
    DEV_EMAIL_OVERRIDE_TO: z.email().optional(),
    RESEND_API_KEY: requiredForResend,
    RESEND_WEBHOOK_SECRET: requiredForResend,
    /** Both or neither: without them, push notifications are off. */
    VAPID_PUBLIC_KEY: z.string().min(1).optional(),
    VAPID_PRIVATE_KEY: z.string().min(1).optional(),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
})
