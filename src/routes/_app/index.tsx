import { createFileRoute } from '@tanstack/react-router'
import { HomePage } from '#/components/app/home-page'
import { getHome } from '#/lib/home/home.functions'

export const Route = createFileRoute('/_app/')({
  loader: () => getHome(),
  component: HomePage,
})
