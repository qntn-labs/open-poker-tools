import '@tanstack/react-start/server-only'
import { and, eq, inArray } from 'drizzle-orm'
import { sendNotification, WebPushError } from 'web-push'
import type { z } from 'zod'
import type { Db } from '#/db'
import { pushSubscriptions } from '#/db/schema'
import { env } from '#/env'
import type { Viewer } from '#/lib/auth/viewer'
import { logger } from '#/lib/logger'
import type { subscriptionSchema } from './schemas'

const HOUR = 3600
const vapid =
  env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
    ? {
        // Whom a push service can contact. It refuses http, so not localhost.
        subject: env.BETTER_AUTH_URL.startsWith('https:')
          ? env.BETTER_AUTH_URL
          : 'https://github.com/qntn-labs/open-poker-tools',
        publicKey: env.VAPID_PUBLIC_KEY,
        privateKey: env.VAPID_PRIVATE_KEY,
      }
    : null

/** Null when this server has no push keys. The settings are hidden then. */
export const pushPublicKey = vapid?.publicKey ?? null

export type PushMessage = { title: string; body: string; path: string }

export async function subscribe(
  db: Db,
  viewer: Viewer,
  { endpoint, keys }: z.output<typeof subscriptionSchema>,
) {
  const values = { userId: viewer.id, p256dh: keys.p256dh, auth: keys.auth }
  await db
    .insert(pushSubscriptions)
    .values({ endpoint, ...values })
    // Someone else signed in on this browser before.
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: values })
}

export async function unsubscribe(db: Db, viewer: Viewer, endpoint: string) {
  await db
    .delete(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.endpoint, endpoint),
        eq(pushSubscriptions.userId, viewer.id),
      ),
    )
}

export async function sendPush(
  db: Db,
  userIds: readonly string[],
  message: PushMessage,
) {
  if (!vapid || userIds.length === 0) return
  const devices = await db
    .select()
    .from(pushSubscriptions)
    .where(inArray(pushSubscriptions.userId, [...userIds]))
  await Promise.all(
    devices.map(async ({ endpoint, p256dh, auth }) => {
      try {
        await sendNotification(
          { endpoint, keys: { p256dh, auth } },
          JSON.stringify(message),
          { vapidDetails: vapid, TTL: 12 * HOUR, timeout: 10_000 },
        )
      } catch (error) {
        const status = error instanceof WebPushError ? error.statusCode : null
        // The browser no longer wants these.
        if (status === 404 || status === 410) {
          await db
            .delete(pushSubscriptions)
            .where(eq(pushSubscriptions.endpoint, endpoint))
        } else logger.warn({ err: error, status }, 'Push message not sent')
      }
    }),
  )
}
