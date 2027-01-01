import { vi } from 'vitest'
import { databaseUrl, recreateDatabase, TEMPLATE } from './database'

// The marker throws outside the Start build, which these tests do not use.
vi.mock('@tanstack/react-start/server-only', () => ({}))

const name = `opt_test_${process.env.VITEST_POOL_ID ?? '0'}`
await recreateDatabase(name, TEMPLATE)

process.env.DATABASE_URL = databaseUrl(name)
process.env.BETTER_AUTH_URL = 'http://localhost:3000'
process.env.BETTER_AUTH_SECRET = 'integration-tests-secret-of-32-characters'
process.env.EMAIL_DELIVERY = 'log'
process.env.LOG_LEVEL = 'silent'
process.env.VAPID_PUBLIC_KEY = 'test'
process.env.VAPID_PRIVATE_KEY = 'test'
