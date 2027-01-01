import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { ClubPage } from '#/components/clubs/club-page'
import { getClubPage } from '#/lib/clubs/clubs.functions'

const text = z.string().max(64).optional().catch(undefined)

export const Route = createFileRoute('/_app/clubs/$id/')({
  validateSearch: z.object({ invite: text, period: text }),
  loaderDeps: ({ search }) => search,
  loader: ({ params, deps }) => getClubPage({ data: { ...params, ...deps } }),
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.club.name ?? 'Club'} · Open Poker Tools` }],
  }),
  component: ClubPage,
})
