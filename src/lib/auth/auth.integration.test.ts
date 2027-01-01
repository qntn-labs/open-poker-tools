import { eq } from 'drizzle-orm'
import { expect, it, vi } from 'vitest'
import { db } from '#/db'
import { user } from '#/db/schema'
import { sendAccountEmail } from '#/lib/email/account-emails.server'
import { auth } from './server'

vi.mock('#/lib/email/account-emails.server', () => ({
  sendAccountEmail: vi.fn<typeof sendAccountEmail>(),
}))

const call = (path: string, body: object, ip = '10.0.0.1') =>
  auth.handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'x-real-ip': ip,
      },
      body: JSON.stringify(body),
    }),
  )
const account = {
  name: 'River_Rat',
  username: 'River_Rat',
  email: 'river@example.com',
  password: 'correct horse',
}

it('signs up, signs in by email or username, and resets a password', async () => {
  expect((await call('/sign-up/email', account)).status).toBe(200)
  const password = account.password
  expect(
    (await call('/sign-in/email', { email: account.email, password })).status,
  ).toBe(200)
  expect(
    (await call('/sign-in/username', { username: 'river_rat', password }))
      .status,
  ).toBe(200)

  await call('/request-password-reset', {
    email: account.email,
    redirectTo: '/reset-password',
  })
  const url = vi
    .mocked(sendAccountEmail)
    .mock.calls.find(([kind]) => kind === 'reset-password')?.[2]
  const token = new URL(url ?? '').pathname.split('/').at(-1)
  expect(
    (await call('/reset-password', { token, newPassword: 'new password' }))
      .status,
  ).toBe(200)
  expect(
    (
      await call(
        '/sign-in/email',
        { email: account.email, password },
        '10.0.0.2',
      )
    ).status,
  ).toBe(401)
})

it('refuses an account without a username, and cannot be asked for admin', async () => {
  const { username: _, ...anonymous } = account
  const missing = await call(
    '/sign-up/email',
    { ...anonymous, email: 'a@example.com' },
    '10.0.0.3',
  )
  expect(missing.status).toBe(400)

  await call(
    '/sign-up/email',
    { ...account, email: 'b@example.com', username: 'sneaky', role: 'admin' },
    '10.0.0.3',
  )
  const [created] = await db
    .select({ role: user.role })
    .from(user)
    .where(eq(user.username, 'sneaky'))
  expect(created?.role ?? 'user').toBe('user')
})

it('limits password guesses from one address', async () => {
  const guess = () =>
    call(
      '/sign-in/email',
      { email: account.email, password: 'wrong password' },
      '10.0.0.9',
    )
  const statuses: number[] = []
  for (let i = 0; i < 5; i += 1) statuses.push((await guess()).status)
  expect(statuses).toContain(429)
})
