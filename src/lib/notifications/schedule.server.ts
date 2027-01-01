import '@tanstack/react-start/server-only'
import { db } from '#/db'
import { logger } from '#/lib/logger'
import { sendDueAlerts } from './notify.server'

const EVERY_MS = 60_000
// Kept outside the module, which the development server loads again on a change.
const running = globalThis as { alertTimer?: NodeJS.Timeout }

/** Looks every minute for reminders to send, for as long as the server runs. */
export function startAlerts() {
  clearInterval(running.alertTimer)
  running.alertTimer = setInterval(() => {
    sendDueAlerts(db).catch((error: unknown) =>
      logger.error({ err: error }, 'Could not look for alerts'),
    )
  }, EVERY_MS)
  // Otherwise the server cannot stop when a new release takes over.
  running.alertTimer.unref()
}
