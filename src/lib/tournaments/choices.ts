import { getLocations, getStructures } from '#/lib/library/library.functions'
import { getManagedSeries } from '#/lib/series/series.functions'

/** What the tournament form offers from the organizer's own saved things. */
export async function loadChoices() {
  const [locations, structures, series] = await Promise.all([
    getLocations(),
    getStructures(),
    getManagedSeries(),
  ])
  return { locations, structures, series }
}
