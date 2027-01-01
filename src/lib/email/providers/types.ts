import type { EmailProvider } from '../types'

export type ProviderSendEmailInput = {
  from: string
  to: string | string[]
  subject: string
  html: string
  text: string
  replyTo?: string
}

type ProviderSendEmailResult = {
  provider: EmailProvider
  providerMessageId?: string | null
}

export type EmailProviderClient = {
  provider: EmailProvider
  send(input: ProviderSendEmailInput): Promise<ProviderSendEmailResult>
}
