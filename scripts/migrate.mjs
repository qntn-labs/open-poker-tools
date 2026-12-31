// Applies the migrations in drizzle/. Runs on plain Node, so a deployment
// needs neither Bun nor drizzle-kit.
import { existsSync } from 'node:fs'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'

if (existsSync('.env')) process.loadEnvFile('.env')

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is required')

const client = postgres(url, { max: 1, onnotice: () => {} })
try {
  await migrate(drizzle({ client }), { migrationsFolder: './drizzle' })
  console.log('Migrations applied')
} finally {
  await client.end()
}
