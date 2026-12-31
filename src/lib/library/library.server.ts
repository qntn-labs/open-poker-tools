import { and, asc, eq } from 'drizzle-orm'
import type { Db } from '#/db'
import { locations, structures } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'
import type { LocationValues, StructureValues } from './schemas'

// Locations and blind structures are private to the account that saved them.

export function listLocations(db: Db, viewer: Viewer) {
  return db
    .select()
    .from(locations)
    .where(eq(locations.ownerId, viewer.id))
    .orderBy(asc(locations.name))
}

export async function saveLocation(
  db: Db,
  viewer: Viewer,
  id: string | null,
  values: LocationValues,
) {
  const [saved] = id
    ? await db
        .update(locations)
        .set(values)
        .where(and(eq(locations.id, id), eq(locations.ownerId, viewer.id)))
        .returning()
    : await db
        .insert(locations)
        .values({ ...values, ownerId: viewer.id })
        .returning()
  if (!saved) throw new AppError('Location not found', 'missing')
  return saved
}

export async function deleteLocation(db: Db, viewer: Viewer, id: string) {
  await db
    .delete(locations)
    .where(and(eq(locations.id, id), eq(locations.ownerId, viewer.id)))
}

export function listStructures(db: Db, viewer: Viewer) {
  return db
    .select()
    .from(structures)
    .where(eq(structures.ownerId, viewer.id))
    .orderBy(asc(structures.name))
}

export async function saveStructure(
  db: Db,
  viewer: Viewer,
  id: string | null,
  values: StructureValues,
) {
  const [saved] = id
    ? await db
        .update(structures)
        .set(values)
        .where(and(eq(structures.id, id), eq(structures.ownerId, viewer.id)))
        .returning()
    : await db
        .insert(structures)
        .values({ ...values, ownerId: viewer.id })
        .returning()
  if (!saved) throw new AppError('Structure not found', 'missing')
  return saved
}

export async function deleteStructure(db: Db, viewer: Viewer, id: string) {
  await db
    .delete(structures)
    .where(and(eq(structures.id, id), eq(structures.ownerId, viewer.id)))
}
