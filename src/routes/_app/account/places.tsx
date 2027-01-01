import { createFileRoute } from '@tanstack/react-router'
import { PlacesPage } from '#/components/library/library-pages'
import { getManagedClubs } from '#/lib/clubs/clubs.functions'
import { getLocations } from '#/lib/library/library.functions'

export const Route = createFileRoute('/_app/account/places')({
  loader: async () => {
    const [places, clubs] = await Promise.all([
      getLocations(),
      getManagedClubs(),
    ])
    return { places, clubs }
  },
  component: PlacesPage,
})
