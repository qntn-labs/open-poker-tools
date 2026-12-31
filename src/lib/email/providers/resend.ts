import { Resend } from 'resend'
import { env } from '#/env'
import type { EmailProviderClient, ProviderSendEmailInput } from './types'

export const resendEmailProvider: EmailProviderClient = {
  provider: 'resend',
  async send(input: ProviderSendEmailInput) {
    const resend = new Resend(env.RESEND_API_KEY)
    const result = await resend.emails.send({
      from: input.from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      tags: [
        { name: 'application', value: 'open-poker-tools' },
        {
          name: 'environment',
          value: process.env.NODE_ENV ?? 'unknown',
        },
      ],
      ...(input.text ? { text: input.text } : {}),
      ...(input.replyTo ? { replyTo: input.replyTo } : {}),
    })

    if (result.error) {
      throw new Error(
        result.error.message || 'Failed to send email with Resend',
      )
    }

    return {
      provider: 'resend',
      providerMessageId: result.data?.id ?? null,
    }
  },
}
