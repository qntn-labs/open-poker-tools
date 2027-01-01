import { definePlugin } from 'nitro'

/**
 * The app itself loads with the first request, and with it the timer for
 * reminders. This makes that request, so a restart at night misses none.
 */
export default definePlugin((server) => {
  setTimeout(() => {
    void server.fetch(new Request('http://localhost/api/health'))
  })
})
