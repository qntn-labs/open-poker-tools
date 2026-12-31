/**
 * Structured server-side logger (Pino).
 *
 * Usage:
 *   import { logger } from '#/lib/logger'
 *   logger.info({ userId }, 'Profile updated')
 *   logger.error({ err, userId }, 'DB query failed')
 *
 * For scoped child loggers:
 *   const log = logger.child({ userId })
 *   log.info('listProfiles called')
 */
import { createRequire } from 'node:module'
import pino from 'pino'

function getDefaultLogLevel(env: string | undefined): pino.LevelWithSilent {
  switch (env) {
    case 'test':
      return 'error'
    case 'development':
      return 'debug'
    default:
      return 'info'
  }
}

const nodeEnv = process.env.NODE_ENV
const isDev = nodeEnv === 'development'
const defaultLogLevel: pino.LevelWithSilent = getDefaultLogLevel(nodeEnv)

export const logger = pino({
  level: process.env.LOG_LEVEL ?? defaultLogLevel,
  ...(isDev && {
    transport: {
      // A full path: pino cannot find the package from inside Vite.
      target: createRequire(import.meta.url).resolve('pino-pretty'),
      options: {
        colorize: true,
        translateTime: 'HH:MM:ss',
        ignore: 'pid,hostname',
      },
    },
  }),
})
