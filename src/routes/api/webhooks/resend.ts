import { createFileRoute } from '@tanstack/react-router'

import { handleResendWebhookRequest } from '#/lib/email/webhooks/resend-route'

export const Route = createFileRoute('/api/webhooks/resend')({
  server: {
    handlers: {
      POST: handleResendWebhookRequest,
    },
  },
})
