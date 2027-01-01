import { sql } from 'drizzle-orm'
import { db } from '#/db'
import { logger } from '#/lib/logger'

/** Railway sends traffic to a new release only once this answers 200. */
export async function handleHealthcheck() {
  try {
    await db.execute(sql`select 1`)
    return Response.json({ status: 'ok' })
  } catch (error) {
    logger.error({ err: error }, 'Healthcheck failed')
    return Response.json({ status: 'error' }, { status: 503 })
  }
}
