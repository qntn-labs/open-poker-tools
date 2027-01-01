import { createFileRoute } from '@tanstack/react-router'
import { TvCodePage } from '#/components/tv/tv-code-page'

export const Route = createFileRoute('/_app/tv')({
  head: () => ({ meta: [{ title: 'Open the TV clock · Open Poker Tools' }] }),
  component: TvCodePage,
})
