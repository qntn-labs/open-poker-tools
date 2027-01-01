import { createFileRoute } from '@tanstack/react-router'
import { StructuresPage } from '#/components/library/library-pages'
import { getManagedClubs } from '#/lib/clubs/clubs.functions'
import { getStructures } from '#/lib/library/library.functions'

export const Route = createFileRoute('/_app/account/structures')({
  loader: async () => {
    const [structures, clubs] = await Promise.all([
      getStructures(),
      getManagedClubs(),
    ])
    return { structures, clubs }
  },
  component: StructuresPage,
})
