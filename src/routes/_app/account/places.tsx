import { createFileRoute } from '@tanstack/react-router'
import { PlacesPage } from '#/components/library/library-pages'
import { getLocations } from '#/lib/library/library.functions'

export const Route = createFileRoute('/_app/account/places')({
  loader: () => getLocations(),
  component: PlacesPage,
})
