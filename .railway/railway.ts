import {
  defineRailway,
  github,
  postgres,
  preserve,
  project,
  service,
} from 'railway/iac'

/**
 * The whole deployment: one app and one database.
 *
 *   railway link && bun run railway:plan && bun run railway:apply
 *
 * The preserved values are set once in the dashboard, and never in this file.
 */
export default defineRailway(() => {
  const database = postgres('Postgres')
  const app = service('open-poker-tools', {
    source: github('qntn-labs/open-poker-tools', { branch: 'main' }),
    build: { builder: 'RAILPACK', buildCommand: 'bun run build' },
    deploy: {
      startCommand: 'node .output/server/index.mjs',
      preDeployCommand: ['node scripts/migrate.mjs'],
      healthcheckPath: '/api/health',
      healthcheckTimeout: 60,
    },
    env: {
      NODE_ENV: 'production',
      HOST: '0.0.0.0',
      PORT: '3000',
      RAILPACK_NODE_VERSION: '24',
      DATABASE_URL: database.env.DATABASE_URL,
      BETTER_AUTH_URL: preserve(),
      BETTER_AUTH_SECRET: preserve(),
      EMAIL_FROM: preserve(),
      RESEND_API_KEY: preserve(),
      RESEND_WEBHOOK_SECRET: preserve(),
      VAPID_PUBLIC_KEY: preserve(),
      VAPID_PRIVATE_KEY: preserve(),
    },
  })
  return project('open-poker-tools', { resources: [database, app] })
})
