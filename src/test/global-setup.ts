import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { databaseUrl, recreateDatabase, TEMPLATE } from './database'

export default async function setup() {
  await recreateDatabase(TEMPLATE)
  const client = postgres(databaseUrl(TEMPLATE), {
    max: 1,
    onnotice: () => {},
  })
  await migrate(drizzle({ client }), { migrationsFolder: './drizzle' })
  await client.end()
}
