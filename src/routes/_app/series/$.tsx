import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { getSeasonClub } from '#/lib/clubs/clubs.functions'

/** Series became clubs with seasons. Links people saved or shared still work. */
export const Route = createFileRoute('/_app/series/$')({
  beforeLoad: async ({ location }) => {
    const first = location.pathname.split('/')[2]
    if (first === 'new') throw redirect({ to: '/clubs/new', replace: true })
    const { data: id } = z.uuid().safeParse(first)
    if (!id) throw redirect({ to: '/clubs', replace: true })
    const { clubId } = await getSeasonClub({ data: { id } })
    throw redirect({
      to: '/clubs/$id',
      params: { id: clubId },
      search: { period: id },
      replace: true,
    })
  },
})
