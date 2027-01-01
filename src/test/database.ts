import postgres from 'postgres'

/** Tests only ever create and drop databases named opt_test_*. */
const serverUrl =
  process.env.TEST_DATABASE_URL ??
  'postgres://postgres:postgres@localhost:5434/postgres'

export function databaseUrl(name: string) {
  const url = new URL(serverUrl)
  url.pathname = `/${name}`
  return url.toString()
}

export const TEMPLATE = 'opt_test_template'

export async function recreateDatabase(name: string, template?: string) {
  const client = postgres(serverUrl, { max: 1, onnotice: () => {} })
  await client.unsafe(`drop database if exists ${name} with (force)`)
  await client.unsafe(
    `create database ${name}${template ? ` template ${template}` : ''}`,
  )
  await client.end()
}
