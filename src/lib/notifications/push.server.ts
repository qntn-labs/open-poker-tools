import '@tanstack/react-start/server-only'
import { and, eq, inArray, notExists } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import { sendNotification, WebPushError } from 'web-push'
import type { z } from 'zod'
import type { Db } from '#/db'
import { mutedAlerts, pushSubscriptions } from '#/db/schema'
import { env } from '#/env'
import type { Viewer } from '#/lib/auth/viewer'
import { logger } from '#/lib/logger'
import type { Alert } from './alerts'
import type { alertSchema, subscriptionSchema } from './schemas'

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

export function notMuted(db: Db, userId: AnyPgColumn, alert: Alert) {
  return notExists(
    db
      .select({ alert: mutedAlerts.alert })
      .from(mutedAlerts)
      .where(and(eq(mutedAlerts.userId, userId), eq(mutedAlerts.alert, alert))),
  )
}

export async function getMutedAlerts(db: Db, viewer: Viewer) {
  const rows = await db
    .select({ alert: mutedAlerts.alert })
    .from(mutedAlerts)
    .where(eq(mutedAlerts.userId, viewer.id))
  return rows.map((row) => row.alert)
}

export async function setAlert(
  db: Db,
  viewer: Viewer,
  { alert, on }: z.output<typeof alertSchema>,
) {
  const row = { userId: viewer.id, alert }
  if (on) {
    await db
      .delete(mutedAlerts)
      .where(
        and(eq(mutedAlerts.userId, viewer.id), eq(mutedAlerts.alert, alert)),
      )
  } else await db.insert(mutedAlerts).values(row).onConflictDoNothing()
}

export async function sendPush(
  db: Db,
  userIds: readonly string[],
  message: PushMessage,
  /** `alert` skips who turned it off. `ttl` is how long it stays news. */
  { alert, ttl = 12 * HOUR }: { alert?: Alert; ttl?: number } = {},
) {
  if (!vapid || userIds.length === 0) return
  const devices = await db
    .select()
    .from(pushSubscriptions)
    .where(
      and(
        inArray(pushSubscriptions.userId, [...userIds]),
        alert && notMuted(db, pushSubscriptions.userId, alert),
      ),
    )
  await Promise.all(
    devices.map(async ({ endpoint, p256dh, auth }) => {
      try {
        await sendNotification(
          { endpoint, keys: { p256dh, auth } },
          JSON.stringify(message),
          { vapidDetails: vapid, TTL: ttl, timeout: 10_000 },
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
