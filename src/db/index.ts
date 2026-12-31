import '@tanstack/react-start/server-only'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { env } from '#/env'

const client = postgres(env.DATABASE_URL, { max: 10 })

export const db = drizzle({ client })

export type Db = typeof db
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
