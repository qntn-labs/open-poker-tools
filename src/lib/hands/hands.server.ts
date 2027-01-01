import { and, desc, eq } from 'drizzle-orm'
import type { Db } from '#/db'
import { hands, user } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'
import { LATEST_HANDS } from './schemas'
import type { HandDetails, SaveHandValues } from './schemas'

const owned = (viewer: Viewer, id: string) =>
  and(eq(hands.id, id), eq(hands.ownerId, viewer.id))
const missing = () => new AppError('Hand not found', 'missing')

export function listHands(db: Db, viewer: Viewer) {
  return db
    .select({
      id: hands.id,
      title: hands.title,
      hand: hands.hand,
      shared: hands.shared,
      createdAt: hands.createdAt,
    })
    .from(hands)
    .where(eq(hands.ownerId, viewer.id))
    .orderBy(desc(hands.createdAt))
    .limit(LATEST_HANDS)
}

/** A hand that is not shared answers "not found" to everyone else. */
export async function getHand(db: Db, viewer: Viewer | null, id: string) {
  const [row] = await db
    .select({
      id: hands.id,
      title: hands.title,
      note: hands.note,
      hand: hands.hand,
      shared: hands.shared,
      createdAt: hands.createdAt,
      ownerId: hands.ownerId,
      owner: user.displayUsername,
    })
    .from(hands)
    .innerJoin(user, eq(user.id, hands.ownerId))
    .where(eq(hands.id, id))
  if (!row) throw missing()
  const { ownerId, ...hand } = row
  const isOwner = ownerId === viewer?.id
  if (!isOwner && !hand.shared) throw missing()
  return { ...hand, isOwner }
}

export async function createHand(
  db: Db,
  viewer: Viewer,
  values: SaveHandValues,
) {
  const [saved] = await db
    .insert(hands)
    .values({ ...values, ownerId: viewer.id })
    .returning({ id: hands.id })
  if (!saved) throw new Error('The hand was not saved')
  return saved
}

export async function updateHand(
  db: Db,
  viewer: Viewer,
  id: string,
  values: Partial<HandDetails> & { shared?: boolean },
) {
  const [saved] = await db
    .update(hands)
    .set(values)
    .where(owned(viewer, id))
    .returning({ id: hands.id })
  if (!saved) throw missing()
  return saved
}

export async function deleteHand(db: Db, viewer: Viewer, id: string) {
  await db.delete(hands).where(owned(viewer, id))
}
