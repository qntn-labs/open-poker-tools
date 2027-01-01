import { and, asc, eq, inArray, or } from 'drizzle-orm'
import type { Db, Tx } from '#/db'
import { clubMembers, locations, structures } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'
import type { LocationValues, StructureValues } from './schemas'

// Places and blind structures belong to the account that saved them. Shared with
// a club, all of its organizers can use and change them.

/** The clubs the viewer organizes. */
const myClubs = (db: Db | Tx, viewer: Viewer) =>
  db
    .select({ id: clubMembers.clubId })
    .from(clubMembers)
    .where(
      and(eq(clubMembers.userId, viewer.id), eq(clubMembers.role, 'organizer')),
    )

const mayUse = (
  db: Db | Tx,
  viewer: Viewer,
  table: typeof locations | typeof structures,
) =>
  or(eq(table.ownerId, viewer.id), inArray(table.clubId, myClubs(db, viewer)))

export async function assertMayUsePlace(tx: Tx, viewer: Viewer, id: string) {
  const [place] = await tx
    .select({ id: locations.id })
    .from(locations)
    .where(and(eq(locations.id, id), mayUse(tx, viewer, locations)))
  if (!place) throw new AppError('Choose one of your own locations')
}

async function checkClub(db: Db, viewer: Viewer, clubId: string | null) {
  if (!clubId) return
  const mine = await myClubs(db, viewer)
  if (!mine.some((club) => club.id === clubId)) {
    throw new AppError('Only an organizer of the club can add to it')
  }
}

export function listLocations(db: Db, viewer: Viewer) {
  return db
    .select()
    .from(locations)
    .where(mayUse(db, viewer, locations))
    .orderBy(asc(locations.name))
}

export async function saveLocation(
  db: Db,
  viewer: Viewer,
  id: string | null,
  values: LocationValues,
) {
  await checkClub(db, viewer, values.clubId)
  const [saved] = id
    ? await db
        .update(locations)
        .set(values)
        .where(and(eq(locations.id, id), mayUse(db, viewer, locations)))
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
    .where(and(eq(locations.id, id), mayUse(db, viewer, locations)))
}

export function listStructures(db: Db, viewer: Viewer) {
  return db
    .select()
    .from(structures)
    .where(mayUse(db, viewer, structures))
    .orderBy(asc(structures.name))
}

export async function saveStructure(
  db: Db,
  viewer: Viewer,
  id: string | null,
  values: StructureValues,
) {
  await checkClub(db, viewer, values.clubId)
  const [saved] = id
    ? await db
        .update(structures)
        .set(values)
        .where(and(eq(structures.id, id), mayUse(db, viewer, structures)))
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
    .where(and(eq(structures.id, id), mayUse(db, viewer, structures)))
}
