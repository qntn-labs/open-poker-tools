import { isNotFound } from '@tanstack/react-router'

/**
 * A failure the person can do something about. Its message is shown to them;
 * anything else thrown on the server is logged and replaced (src/start.ts).
 */
export class AppError extends Error {
  readonly status: number

  constructor(
    message: string,
    kind: 'invalid' | 'unauthenticated' | 'forbidden' | 'missing' = 'invalid',
  ) {
    super(message)
    this.name = 'AppError'
    this.status = {
      invalid: 400,
      unauthenticated: 401,
      forbidden: 403,
      missing: 404,
    }[kind]
  }
}

export function errorMessage(error: unknown) {
  if (isNotFound(error)) return 'This no longer exists, or is private'
  return error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Please try again.'
}
