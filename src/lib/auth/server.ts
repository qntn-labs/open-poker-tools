import '@tanstack/react-start/server-only'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError } from 'better-auth/api'
import { admin, username } from 'better-auth/plugins'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { db } from '#/db'
import * as authSchema from '#/db/schema/auth'
import { env } from '#/env'
import { leaveEverything } from '#/lib/account/delete-account.server'
import { sendAccountEmail } from '#/lib/email/account-emails.server'
import { AppError } from '#/lib/errors'
import { usernameSchema } from './schemas'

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
      usernameValidator: (value) => usernameSchema.safeParse(value).success,
    }),
    tanstackStartCookies(),
  ],
})
