import { createFileRoute } from '@tanstack/react-router'
import { StructuresPage } from '#/components/library/library-pages'
import { getStructures } from '#/lib/library/library.functions'

export const Route = createFileRoute('/_app/account/structures')({
  loader: () => getStructures(),
  component: StructuresPage,
})
