import handler, { createServerEntry } from '@tanstack/react-start/server-entry'
import { startAlerts } from '#/lib/notifications/schedule.server'

startAlerts()

export default createServerEntry({ fetch: handler.fetch })
