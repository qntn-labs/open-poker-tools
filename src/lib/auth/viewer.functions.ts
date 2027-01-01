import { redirect } from '@tanstack/react-router'
import { createMiddleware, createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { AppError } from '#/lib/errors'
import { auth } from './server'
import type { Viewer } from './viewer'

/** Adds `viewer`, or null for a visitor without an account. */
export const withViewer = createMiddleware({ type: 'function' }).server(
  async ({ next }) => {
    const session = await auth.api.getSession({ headers: getRequestHeaders() })
    const viewer: Viewer | null = session && {
      id: session.user.id,
      username: session.user.displayUsername ?? session.user.name,
      image: session.user.image ?? null,
      isAdmin: session.user.role === 'admin',
    }
    return next({ context: { viewer } })
  },
)

/** Refuses visitors, so `viewer` is always set. */
export const requireViewer = createMiddleware({ type: 'function' })
  .middleware([withViewer])
  .server(async ({ next, context }) => {
    if (!context.viewer) throw new AppError('Sign in first', 'unauthenticated')
    return next({ context: { viewer: context.viewer } })
  })

export const getViewer = createServerFn({ method: 'GET' })
  .middleware([withViewer])
  .handler(({ context }) => context.viewer)

/** For pages that need an account: sends visitors to sign in and back. */
export async function requireSignIn(href: string) {
  const viewer = await getViewer()
  if (!viewer) throw redirect({ to: '/sign-in', search: { redirect: href } })
  return viewer
}

/** What only the person themself may see about their account. */
export const getAccount = createServerFn({ method: 'GET' })
  .middleware([requireViewer])
  .handler(async () => {
    const session = await auth.api.getSession({ headers: getRequestHeaders() })
    return { email: session?.user.email ?? '' }
  })
