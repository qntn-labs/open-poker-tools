import { logger } from '#/lib/logger'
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
    intro: 'Confirm this address so we can reach you about your tournaments.',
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

const escapeHtml = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

function renderEmail(options: {
  intro: string
  action: string
  url: string
  outro: string
}) {
  return {
    text: `${options.intro}\n\n${options.action}: ${options.url}\n\n${options.outro}`,
    html: `<div style="font-family:sans-serif;font-size:16px;line-height:1.5;color:#14151a;max-width:480px">
<p>${escapeHtml(options.intro)}</p>
<p><a href="${escapeHtml(options.url)}" style="display:inline-block;background:#2438d4;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">${escapeHtml(options.action)}</a></p>
<p style="color:#5b5e6b">${escapeHtml(options.outro)}</p>
</div>`,
  }
}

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
