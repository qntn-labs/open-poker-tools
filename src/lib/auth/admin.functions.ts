import { notFound } from '@tanstack/react-router'
import { createMiddleware, createServerFn } from '@tanstack/react-start'
import { count, desc, ilike, or } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '#/db'
import { user } from '#/db/schema'
import { withViewer } from './viewer.functions'

/** Others are told the page does not exist. */
const requireAdmin = createMiddleware({ type: 'function' })
  .middleware([withViewer])
  .server(async ({ next, context }) => {
    if (!context.viewer?.isAdmin) throw notFound()
    return next({ context: { viewer: context.viewer } })
  })

const PAGE_SIZE = 50

/** Changes go through Better Auth's admin endpoints, which check the role. */
export const getUsers = createServerFn({ method: 'GET' })
  .middleware([requireAdmin])
  .validator(z.object({ search: z.string().max(100) }))
  .handler(async ({ data: { search } }) => {
    const like = `%${search.replace(/[\\%_]/g, String.raw`\$&`)}%`
    const matches = search
      ? or(ilike(user.name, like), ilike(user.email, like))
      : undefined
    const [users, [total]] = await Promise.all([
      db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          banned: user.banned,
          createdAt: user.createdAt,
        })
        .from(user)
        .where(matches)
        .orderBy(desc(user.createdAt))
        .limit(PAGE_SIZE),
      db.select({ count: count() }).from(user).where(matches),
    ])
    return { users, total: total?.count ?? 0 }
  })
