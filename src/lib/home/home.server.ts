import { and, asc, eq, inArray } from 'drizzle-orm'
import type { Db } from '#/db'
import { results, tournamentPlayers, tournaments, user } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { getClubPage, listClubs } from '#/lib/clubs/clubs.server'
import { listTournaments } from '#/lib/tournaments/manage.server'
import { organizedBy } from '#/lib/tournaments/people.server'

/** Few enough to fit on a phone. The rest has its own page. */
const LATEST = 3

/** What someone opens the app for, or null for a visitor. */
export async function getHome(db: Db, viewer: Viewer | null) {
  if (!viewer) return null
  const { mine, invited, club } = await listTournaments(db, viewer)
  // A game nobody started is not what comes next, a day later.
  const recent = Date.now() - 24 * 3_600_000
  const ahead = mine
    .filter(
      (game) =>
        game.status === 'running' ||
        (game.status === 'scheduled' && game.startsAt.getTime() > recent),
    )
    .toSorted(
      (a, b) =>
        Number(b.status === 'running') - Number(a.status === 'running') ||
        a.startsAt.getTime() - b.startsAt.getTime(),
    )
  const played = mine
    .filter((game) => game.status === 'finished')
    .slice(0, LATEST)
  const [next, ...after] = ahead
  // Called off is news for whoever planned to come.
  const canceled = mine.filter(
    (game) =>
      game.status === 'canceled' && game.startsAt.getTime() > Date.now(),
  )
  const later = [...after, ...canceled].toSorted(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
  )

  const [manage, joined, scores, myClubs] = await Promise.all([
    next
      ? db
          .select({ id: tournaments.id })
          .from(tournaments)
          .where(
            and(
              eq(tournaments.id, next.id),
              organizedBy(db, viewer, ['organizer', 'floor']),
            ),
          )
      : [],
    next
      ? db
          .select({ status: tournamentPlayers.status })
          .from(tournamentPlayers)
          .where(
            and(
              eq(tournamentPlayers.tournamentId, next.id),
              eq(tournamentPlayers.userId, viewer.id),
            ),
          )
      : [],
    played.length > 0
      ? db
          .select({
            tournamentId: results.tournamentId,
            place: results.place,
            prizeCents: results.prizeCents,
            bountyCents: results.bountyCents,
            userId: tournamentPlayers.userId,
            guestName: tournamentPlayers.guestName,
            username: user.displayUsername,
          })
          .from(results)
          .innerJoin(
            tournamentPlayers,
            eq(tournamentPlayers.id, results.playerId),
          )
          .leftJoin(user, eq(user.id, tournamentPlayers.userId))
          .where(
            inArray(
              results.tournamentId,
              played.map((game) => game.id),
            ),
          )
          .orderBy(asc(results.place))
      : [],
    listClubs(db, viewer),
  ])

  return {
    next: next
      ? {
          ...next,
          manage: viewer.isAdmin || manage.length > 0,
          me: joined[0]?.status ?? null,
        }
      : null,
    later: later.slice(0, LATEST),
    invited,
    club,
    played: played.map((game) => {
      const of = scores.filter((score) => score.tournamentId === game.id)
      const me = of.find((score) => score.userId === viewer.id)
      return {
        ...game,
        // More than one after an even deal.
        winners: of
          .filter((score) => score.place === 1)
          .map((score) => score.guestName ?? score.username ?? 'Player'),
        me: me
          ? { place: me.place, wonCents: me.prizeCents + me.bountyCents }
          : null,
      }
    }),
    myClubs: await Promise.all(
      myClubs.slice(0, LATEST).map(async ({ id, name }) => {
        const { leaderboard } = await getClubPage(db, viewer, id)
        return {
          id,
          name,
          games: leaderboard?.games ?? 0,
          players: leaderboard?.rows.length ?? 0,
          rank:
            leaderboard?.rows.find((row) => row.key === viewer.id)?.rank ??
            null,
        }
      }),
    ),
  }
}

export type Home = NonNullable<Awaited<ReturnType<typeof getHome>>>
