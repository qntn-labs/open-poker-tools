import '@tanstack/react-start/server-only'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from 'better-auth/api'
import { admin, username } from 'better-auth/plugins'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { db } from '#/db'
import * as authSchema from '#/db/schema/auth'
import { env } from '#/env'
import { leaveEverything } from '#/lib/account/delete-account.server'
import { sendAccountEmail } from '#/lib/email/account-emails.server'
import { AppError } from '#/lib/errors'
import { usernameKey, usernameSchema } from './schemas'

async function confirmPassword(
  ctx: Parameters<Parameters<typeof createAuthMiddleware>[0]>[0],
) {
  const session = await getSessionFromCtx(ctx)
  if (!session) throw new APIError('UNAUTHORIZED')
  const account = await ctx.context.internalAdapter.findCredentialAccount(
    session.user.id,
  )
  const password: unknown = ctx.body?.password
  const matches =
    account?.password &&
    typeof password === 'string' &&
    password.length <= 128 &&
    (await ctx.context.password.verify({ hash: account.password, password }))
  if (!matches) {
    throw new APIError('BAD_REQUEST', {
      message: 'Enter your current password',
    })
  }
}

export const auth = betterAuth({
  appName: 'Open Poker Tools',
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: 'pg', schema: authSchema }),
  emailAndPassword: {
    enabled: true,
    revokeSessionsOnPasswordReset: true,
    // Not awaited: the reply must take as long for an unknown address.
    sendResetPassword: async ({ user, url }) =>
      void sendAccountEmail('reset-password', user.email, url),
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) =>
      void sendAccountEmail('verify-email', user.email, url),
  },
  user: {
    changeEmail: {
      enabled: true,
      // Sent to the current address, so a stolen session cannot move the account.
      sendChangeEmailConfirmation: async ({ user, newEmail, url }) =>
        void sendAccountEmail('change-email', user.email, url, newEmail),
    },
    deleteUser: {
      enabled: true,
    },
  },
  rateLimit: {
    enabled: true,
    // Kept in the database, so a restart or second server does not reset it.
    storage: 'database',
    customRules: {
      '/sign-up/email': { window: 60, max: 5 },
      '/request-password-reset': { window: 60, max: 3 },
      '/is-username-available': { window: 60, max: 30 },
    },
  },
  advanced: {
    // Railway sets x-real-ip itself. A client can add to x-forwarded-for.
    ipAddress: { ipAddressHeaders: ['x-real-ip'] },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === '/sign-up/email' || ctx.path === '/update-user') {
        // The name others see is always the unique username. Left to the
        // request, anyone could call themselves like someone else.
        // Changed in place: Better Auth ignores a new body.
        const { body } = ctx
        delete body?.displayUsername
        delete body?.name
        if (body?.username !== undefined) {
          body.displayUsername = body.username
          body.name = body.username
        }
      }
      // A session left open somewhere is not enough to take or end an account.
      if (ctx.path === '/change-email' || ctx.path === '/delete-user') {
        await confirmPassword(ctx)
      }
    }),
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          if (!('username' in user) || !user.username) {
            throw new APIError('BAD_REQUEST', { message: 'Choose a username' })
          }
          return { data: { ...user, image: null } }
        },
      },
      update: {
        // Pictures only come from lib/account/avatars: an address of someone's
        // own choosing would let them log everyone who sees it.
        before: async (changes) => ({ data: { ...changes, image: undefined } }),
      },
      delete: {
        // Here and not in deleteUser, so it also covers an admin doing it.
        before: async ({ id }) => {
          try {
            await leaveEverything(db, id)
          } catch (error) {
            if (!(error instanceof AppError)) throw error
            throw new APIError('BAD_REQUEST', { message: error.message })
          }
        },
      },
    },
  },
  plugins: [
    admin(),
    username({
      minUsernameLength: 3,
      maxUsernameLength: 32,
      usernameNormalization: usernameKey,
      // Compared, because the schema would trim a space and this cannot.
      usernameValidator: (value) =>
        usernameSchema.safeParse(value).data === value,
    }),
    tanstackStartCookies(),
  ],
})
