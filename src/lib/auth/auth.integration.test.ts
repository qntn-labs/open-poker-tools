import { eq } from 'drizzle-orm'
import { expect, it, vi } from 'vitest'
import { db } from '#/db'
import { user } from '#/db/schema'
import { sendAccountEmail } from '#/lib/email/account-emails.server'
import { auth } from './server'

vi.mock('#/lib/email/account-emails.server', () => ({
  sendAccountEmail: vi.fn<typeof sendAccountEmail>(),
}))

const call = (path: string, body: object, ip = '10.0.0.1', cookie = '') =>
  auth.handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'x-real-ip': ip,
        cookie,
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

const signUp = async (username: string, ip: string, extra = {}) => {
  const response = await call(
    '/sign-up/email',
    { ...account, username, email: `${username}@example.com`, ...extra },
    ip,
  )
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
  return { response, cookie }
}
const names = async (email: string) => {
  const [found] = await db
    .select({
      username: user.username,
      displayUsername: user.displayUsername,
      name: user.name,
    })
    .from(user)
    .where(eq(user.email, email))
  return found
}

it('shows people under their own username only', async () => {
  const ip = '10.0.0.20'
  const { cookie } = await signUp('Mallory', ip, {
    name: 'Alice',
    displayUsername: 'Alice',
  })
  const own = {
    username: 'mallory',
    displayUsername: 'Mallory',
    name: 'Mallory',
  }
  expect(await names('mallory@example.com')).toEqual(own)
  await call(
    '/update-user',
    { displayUsername: 'Alice', name: 'Alice' },
    ip,
    cookie,
  )
  expect(await names('mallory@example.com')).toEqual(own)
  // Renaming changes what others see too.
  await call('/update-user', { username: 'Mal' }, ip, cookie)
  expect(await names('mallory@example.com')).toEqual({
    username: 'mal',
    displayUsername: 'Mal',
    name: 'Mal',
  })
  const padded = await signUp('mal ', ip, { email: 'space@example.com' })
  expect(padded.response.status).toBe(400)
})

it('takes accents and spaces, but not someone else’s name with an accent', async () => {
  const ip = '10.0.0.22'
  const { response } = await signUp('Anaïs Roy', ip, {
    email: 'anais@example.com',
  })
  expect(response.status).toBe(200)
  expect(await names('anais@example.com')).toEqual({
    username: 'anais roy',
    displayUsername: 'Anaïs Roy',
    name: 'Anaïs Roy',
  })
  const copy = await signUp('Anais Roy', ip, { email: 'copy@example.com' })
  expect(copy.response.ok).toBe(false)
  const signIn = await call(
    '/sign-in/username',
    { username: 'anaïs roy', password: account.password },
    ip,
  )
  expect(signIn.status).toBe(200)
  // Cyrillic letters look the same as these, and are not.
  const lookalike = await signUp('Аnаis', ip, { email: 'look@example.com' })
  expect(lookalike.response.status).toBe(400)
})

it('asks for the password before moving or deleting an account', async () => {
  const ip = '10.0.0.21'
  const { cookie } = await signUp('owner', ip)
  const newEmail = 'new@example.com'
  const attempt = async (path: string, body: object) =>
    (await call(path, body, ip, cookie)).status
  expect(await attempt('/change-email', { newEmail })).toBe(400)
  expect(
    await attempt('/change-email', { newEmail, password: 'wrong password' }),
  ).toBe(400)
  expect(await attempt('/delete-user', {})).toBe(400)
  const { password } = account
  expect(await attempt('/change-email', { newEmail, password })).toBe(200)
  expect(await attempt('/delete-user', { password })).toBe(200)
})
