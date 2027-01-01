import { eq } from 'drizzle-orm'
import { expect, it } from 'vitest'
import { db } from '#/db'
import { avatars, series, tournamentPlayers, user } from '#/db/schema'
import { auth } from '#/lib/auth/server'
import { createSeries, joinSeries } from '#/lib/series/series.server'
import { createGame, createUser } from '#/test/fixtures'
import { leaveEverything } from './delete-account.server'
import { avatarResponse, removeAvatar, saveAvatar } from './avatars.server'

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])

it('stores, serves and removes a profile picture', async () => {
  const viewer = await createUser('ana')
  await saveAvatar(db, viewer, jpeg.toString('base64'))
  const response = await avatarResponse(db, viewer.id)
  expect(response.headers.get('content-type')).toBe('image/jpeg')
  expect(Buffer.from(await response.arrayBuffer())).toEqual(jpeg)

  await removeAvatar(db, viewer)
  expect((await avatarResponse(db, viewer.id)).status).toBe(404)
})

it('refuses anything that is not a JPEG', async () => {
  const viewer = await createUser('ana')
  const svg = Buffer.from('<svg onload="alert(1)"/>').toString('base64')
  await expect(saveAvatar(db, viewer, svg)).rejects.toThrow('cannot be used')
  expect(await db.$count(avatars, eq(avatars.userId, viewer.id))).toBe(0)
})

it('ignores a picture address, and keeps the seats of a deleted account', async () => {
  const { headers } = await auth.api.signUpEmail({
    body: {
      name: 'gone',
      username: 'gone',
      email: 'gone@example.com',
      password: 'correct horse',
      image: 'https://tracker.example/a.gif',
    },
    returnHeaders: true,
  })
  const cookie = headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
  const signedIn = new Headers({ cookie })
  await auth.api.updateUser({
    body: { image: 'https://tracker.example/b.gif' },
    headers: signedIn,
  })
  const [person] = await db.select().from(user).where(eq(user.name, 'gone'))
  expect(person?.image).toBeNull()

  const id = await createGame(await createUser('host'))
  await db
    .insert(tournamentPlayers)
    .values({ tournamentId: id, userId: person?.id })
  await auth.api.deleteUser({
    body: { password: 'correct horse' },
    headers: signedIn,
  })
  const seats = await db
    .select()
    .from(tournamentPlayers)
    .where(eq(tournamentPlayers.tournamentId, id))
  expect(seats).toMatchObject([{ userId: null, guestName: 'Deleted player' }])
})

it('keeps an account that is the only organizer of something in use', async () => {
  const values = {
    name: 'League',
    description: null,
    visibility: 'unlisted' as const,
    locationId: null,
    discordWebhookUrl: null,
  }
  const host = await createUser('host')
  const friend = await createUser('friend')
  const shared = await createSeries(db, host, values)
  await joinSeries(db, friend, shared.id)
  await expect(leaveEverything(db, host.id)).rejects.toThrow('only organizer')

  const alone = await createUser('alone')
  const own = await createSeries(db, alone, values)
  await leaveEverything(db, alone.id)
  expect(await db.$count(series, eq(series.id, own.id))).toBe(0)

  const runner = await createUser('runner')
  await createGame(runner)
  await expect(leaveEverything(db, runner.id)).rejects.toThrow(
    'only organizer of Friday game',
  )
})
