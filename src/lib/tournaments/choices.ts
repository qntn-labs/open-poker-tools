import { getLocations, getStructures } from '#/lib/library/library.functions'
import { getManagedClubs } from '#/lib/clubs/clubs.functions'

/** What the tournament form offers from the organizer's own saved things. */
export async function loadChoices() {
  const [locations, structures, clubs] = await Promise.all([
    getLocations(),
    getStructures(),
    getManagedClubs(),
  ])
  return { locations, structures, clubs }
}
