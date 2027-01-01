import { createFileRoute } from '@tanstack/react-router'

import { handleHealthcheck } from '#/lib/server/health'

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: handleHealthcheck,
    },
  },
})
