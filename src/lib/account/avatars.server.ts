import '@tanstack/react-start/server-only'
import { eq } from 'drizzle-orm'
import type { Db } from '#/db'
import { avatars, user } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'

const MAX_BYTES = 200_000
const JPEG_START = Buffer.from([0xff, 0xd8, 0xff])

export async function saveAvatar(db: Db, viewer: Viewer, base64: string) {
  const jpeg = Buffer.from(base64, 'base64')
  if (!jpeg.subarray(0, 3).equals(JPEG_START) || jpeg.length > MAX_BYTES)
    throw new AppError('That picture cannot be used')
  const updatedAt = new Date()
  await db.transaction(async (tx) => {
    await tx
      .insert(avatars)
      .values({ userId: viewer.id, jpeg, updatedAt })
      .onConflictDoUpdate({
        target: avatars.userId,
        set: { jpeg, updatedAt },
      })
    // The time makes a new address, so browsers can keep each one for good.
    await tx
      .update(user)
      .set({ image: `/api/avatars/${viewer.id}?v=${updatedAt.getTime()}` })
      .where(eq(user.id, viewer.id))
  })
}

export async function removeAvatar(db: Db, viewer: Viewer) {
  await db.transaction(async (tx) => {
    await tx.delete(avatars).where(eq(avatars.userId, viewer.id))
    await tx.update(user).set({ image: null }).where(eq(user.id, viewer.id))
  })
}

export async function avatarResponse(db: Db, userId: string) {
  const [avatar] = await db
    .select({ jpeg: avatars.jpeg })
    .from(avatars)
    .where(eq(avatars.userId, userId))
  if (!avatar) return new Response('Not found', { status: 404 })
  return new Response(new Uint8Array(avatar.jpeg), {
    headers: {
      'content-type': 'image/jpeg',
      'x-content-type-options': 'nosniff',
      'cache-control': 'public, max-age=31536000, immutable',
    },
  })
}
