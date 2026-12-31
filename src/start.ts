import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from '@tanstack/react-start'
import { isNotFound, isRedirect, notFound } from '@tanstack/react-router'
import { setResponseStatus } from '@tanstack/react-start/server'
import { ZodError } from 'zod'
import { AppError } from '#/lib/errors'
import { logger } from '#/lib/logger'

// Better Auth and the email webhook check their own requests.
const csrf = createCsrfMiddleware({
  filter: (context) => context.handlerType === 'serverFn',
})

/**
 * Only messages written for people leave the server, so the new errors
 * deliberately drop their cause.
 */
/* oxlint-disable eslint/preserve-caught-error */
const functionErrors = createMiddleware({ type: 'function' }).server(
  async ({ next }) => {
    try {
      return await next()
    } catch (error) {
      if (isRedirect(error) || isNotFound(error)) throw error
      if (error instanceof AppError) {
        if (error.status === 404) throw notFound()
        setResponseStatus(error.status)
        throw new Error(error.message)
      }
      if (error instanceof ZodError) {
        const [issue] = error.issues
        // A mistyped link: the id in the address is not one of ours.
        if (issue?.path[0] === 'id') throw notFound()
        setResponseStatus(400)
        throw new Error(issue?.message ?? 'Check the form')
      }
      logger.error({ err: error }, 'Server function failed')
      setResponseStatus(500)
      throw new Error('Something went wrong. Please try again.')
    }
  },
)

/* oxlint-enable eslint/preserve-caught-error */

export const startInstance = createStart(() => ({
  requestMiddleware: [csrf],
  functionMiddleware: [functionErrors],
}))
