import { logger } from '#/lib/logger'
import { renderEmail } from './render'
import { sendEmail } from './send'

const EMAILS = {
  'reset-password': {
    subject: 'Reset your password',
    intro: 'Someone asked to reset the password of your account.',
    action: 'Choose a new password',
    outro: 'The link works for one hour. If it was not you, ignore this email.',
  },
  'verify-email': {
    subject: 'Confirm your email address',
    intro: 'Confirm this address so we can reach you about your games.',
    action: 'Confirm email address',
    outro: 'If you did not create an account, ignore this email.',
  },
  'change-email': {
    subject: 'Confirm your new email address',
    intro: 'Someone asked to move your account to another email address.',
    action: 'Approve the change',
    outro: 'If it was not you, ignore this email and change your password.',
  },
} as const

/** Logs a failure instead of throwing: signing up must not depend on email. */
export async function sendAccountEmail(
  kind: keyof typeof EMAILS,
  to: string,
  url: string,
  newEmail?: string,
) {
  const email = EMAILS[kind]
  const intro = newEmail
    ? `${email.intro} New address: ${newEmail}`
    : email.intro
  try {
    await sendEmail({
      to,
      subject: `${email.subject} · Open Poker Tools`,
      ...renderEmail({ ...email, intro, url }),
      metadata: { kind },
    })
  } catch (error) {
    logger.error({ err: error, kind }, 'Account email failed')
  }
}
