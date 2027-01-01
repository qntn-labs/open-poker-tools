import { expect, it } from 'vitest'
import { db } from '#/db'
import type { Viewer } from '#/lib/auth/viewer'
import * as live from '#/lib/tournaments/live.server'
import * as manage from '#/lib/tournaments/manage.server'
import * as people from '#/lib/tournaments/people.server'
import { getTournamentPage } from '#/lib/tournaments/view.server'
import type { Visibility } from '#/lib/tournaments/permissions'
import { clubValues, createGame, createUser } from '#/test/fixtures'
import * as clubs from './clubs.server'
import { DEFAULT_SCORING } from './scoring'

const { createClub, getClubPage, joinClub, listClubs } = clubs

/** Everyone buys in, and goes out from last to first. */
async function play(
  host: Viewer,
  clubId: string,
  visibility: Visibility,
  names: string[],
  seasonId: string | null = null,
) {
  const id = await createGame(host, { clubId, visibility, seasonId })
  const players: string[] = []
  for (const name of names) {
    const { id: playerId } = await people.addGuest(db, host, id, name)
    await live.buyIn(db, host, playerId)
    players.push(playerId)
  }
  await live.controlClock(db, host, id, { type: 'start' })
  for (const playerId of players.slice(1).toReversed())
    await live.eliminate(db, host, playerId, null)
  await live.finish(db, host, id)
  return id
}

it('ranks the same for every member, and matches guests by name', async () => {
  const host = await createUser('host')
  const { id } = await createClub(db, host, clubValues())
  await play(host, id, 'unlisted', ['Ana', 'Bo'])
  await play(host, id, 'members', ['bo', 'Cy'])
  await play(host, id, 'private', ['Secret', 'Bo'])

  const board = async (viewer: Viewer | null) =>
    (await getClubPage(db, viewer, id)).leaderboard
  const member = await createUser('member')
  // Names are for the people in the club.
  expect(await board(member)).toBeNull()
  expect(await board(null)).toBeNull()
  await joinClub(db, member, id)
  expect((await board(member))?.rows).toMatchObject([
    { games: 2, wins: 1, points: 24 },
    { name: 'Ana', points: 14 },
    { name: 'Cy', points: 10 },
  ])
  expect(await board(host)).toEqual(await board(member))
})

it('names the champion of a season by its own rules', async () => {
  const host = await createUser('host')
  const { id } = await createClub(db, host, clubValues())
  const season = await clubs.createSeason(db, host, id, { name: 'Spring' })
  await play(host, id, 'members', ['Ana', 'Bo', 'Cy'], season.id)
  await play(host, id, 'members', ['Cy', 'Bo'], season.id)
  await clubs.updateSeason(db, host, season.id, {
    name: 'Spring cup',
    scoring: {
      ...DEFAULT_SCORING,
      system: 'places',
      places: [3, 2],
      tiebreakers: [],
    },
  })
  const page = async () => await getClubPage(db, host, id)
  expect(await page()).toMatchObject({
    champions: [],
    leaderboard: { rows: [{ points: 4 }, { points: 3 }, { points: 3 }] },
  })
  await clubs.endSeason(db, host, season.id, true)
  expect((await page()).champions).toEqual([
    { id: season.id, season: 'Spring cup', names: ['Bo'] },
  ])
  // The next season starts with the same rules.
  await clubs.createSeason(db, host, id, { name: 'Autumn' })
  expect((await page()).seasons[0]).toMatchObject({
    name: 'Autumn',
    endedAt: null,
    scoring: { system: 'places', places: [3, 2] },
  })
  await clubs.endSeason(db, host, season.id, false)
  expect((await page()).champions).toEqual([])
})

it('lists a club and its games for its members only', async () => {
  const host = await createUser('host')
  const { id } = await createClub(db, host, clubValues())
  const game = await createGame(host, { clubId: id })
  const member = await createUser('member')
  await joinClub(db, member, id)
  expect((await manage.listTournaments(db, member)).club).toMatchObject([
    { id: game },
  ])
  expect(await listClubs(db, member)).toMatchObject([{ id }])

  const stranger = await createUser('stranger')
  expect(await manage.listTournaments(db, stranger)).toEqual({
    mine: [],
    invited: [],
    club: [],
  })
  expect(await listClubs(db, stranger)).toEqual([])
  // With the link, anyone can see what there is to join, but no private game.
  await createGame(host, { clubId: id, visibility: 'private' })
  for (const viewer of [stranger, null]) {
    const page = await getClubPage(db, viewer, id)
    expect(page.games.map((row) => row.id)).toEqual([game])
  }
})

it('lets people in once an organizer agrees, and keeps others out', async () => {
  const host = await createUser('host')
  const [ana, bo] = [await createUser('ana'), await createUser('bo')]
  const { id } = await createClub(
    db,
    host,
    clubValues({ visibility: 'private', approval: true }),
  )
  const code = async () =>
    (await getClubPage(db, host, id)).inviteCode ?? undefined
  const invite = await code()
  await expect(joinClub(db, ana, id)).rejects.toThrow('not found')
  await expect(getClubPage(db, ana, id, { invite: 'no' })).rejects.toThrow(
    'not found',
  )
  for (const viewer of [ana, null]) {
    const page = await getClubPage(db, viewer, id, { invite })
    expect(page).toMatchObject({ members: null, inviteCode: null })
    expect(JSON.stringify(page)).not.toContain(host.username)
  }
  for (const person of [ana, bo])
    expect(await joinClub(db, person, id, invite)).toBe('asked')
  expect((await getClubPage(db, ana, id)).waiting).toBe(true)
  await clubs.answerRequest(db, host, id, ana.id, 'accept')
  await clubs.answerRequest(db, host, id, bo.id, 'block')
  expect((await getClubPage(db, ana, id)).role).toBe('member')
  await expect(joinClub(db, bo, id, invite)).rejects.toThrow('not found')
  await clubs.withdrawRequest(db, bo, id)
  expect((await getClubPage(db, host, id)).blocked).toHaveLength(1)

  // A member who is removed loses the old link too, when it is renewed.
  await clubs.removeClubMember(db, host, id, ana.id)
  await clubs.resetInvite(db, host, id)
  await expect(joinClub(db, ana, id, invite)).rejects.toThrow('not found')
  expect(await joinClub(db, ana, id, await code())).toBe('asked')
})

it('ranks a season, a year or everything', async () => {
  const host = await createUser('host')
  const { id } = await createClub(db, host, clubValues())
  const season = await clubs.createSeason(db, host, id, { name: 'Spring' })
  await play(host, id, 'members', ['Ana', 'Bo'], season.id)
  await play(host, id, 'members', ['Cy', 'Bo'])
  const names = async (period?: string) => {
    const page = await getClubPage(db, host, id, { period })
    return [
      page.period.label,
      page.leaderboard?.rows.map((row) => row.name).toSorted(),
    ]
  }
  expect(await names()).toEqual(['Spring', ['Ana', 'Bo']])
  expect(await names('all')).toEqual(['All time', ['Ana', 'Bo', 'Cy']])
  await clubs.deleteSeason(db, host, season.id)
  expect(await names()).toEqual(['All time', ['Ana', 'Bo', 'Cy']])
})

it('moves a season with its games and its members', async () => {
  const host = await createUser('host')
  const ana = await createUser('ana')
  const from = await createClub(db, host, clubValues())
  const to = await createClub(db, host, clubValues({ name: 'New home' }))
  await joinClub(db, ana, from.id)
  const season = await clubs.createSeason(db, host, from.id, { name: '2026' })
  const game = await play(host, from.id, 'members', ['Cy', 'Bo'], season.id)
  await clubs.moveSeason(db, host, season.id, to.id)
  expect((await getClubPage(db, host, from.id)).played).toEqual([])
  const page = await getClubPage(db, ana, to.id)
  expect(page.played.map((row) => row.id)).toEqual([game])
  expect(page.period.label).toBe('2026')
  expect(await clubs.findSeasonClub(db, ana, season.id)).toEqual({
    clubId: to.id,
  })
})

it('gives a regular guest their results once they have an account', async () => {
  const host = await createUser('host')
  const zoe = await createUser('zoe')
  const { id } = await createClub(db, host, clubValues())
  await clubs.addClubGuest(db, host, id, 'Zoé')
  await expect(clubs.addClubGuest(db, host, id, 'zoe')).rejects.toThrow(
    'already',
  )
  await clubs.addClubGuest(db, host, id, 'Regular')
  await play(host, id, 'members', ['zoe', 'Bo'])
  const game = await createGame(host, { clubId: id, visibility: 'members' })
  const known = await people.listKnownPeople(db, host, game)
  expect(known.map((person) => person.name)).toContain('Regular')
  const guest = (await getClubPage(db, host, id)).guests.find(
    (row) => row.name === 'Zoé',
  )
  await clubs.linkClubGuest(db, host, guest?.id ?? '', zoe.username)
  const page = await getClubPage(db, zoe, id)
  expect(page.leaderboard?.rows[0]).toMatchObject({
    name: zoe.username,
    wins: 1,
  })
  expect((await getClubPage(db, host, id)).guests).toHaveLength(1)
})

it('shows organizers who cannot make it and who has not answered', async () => {
  const host = await createUser('host')
  const [ana, bo] = [await createUser('ana'), await createUser('bo')]
  const { id } = await createClub(db, host, clubValues())
  for (const person of [ana, bo]) await joinClub(db, person, id)
  const game = await createGame(host, { clubId: id, visibility: 'members' })
  await manage.register(db, ana, game)
  expect(await manage.decline(db, ana, game)).toMatchObject({ wasIn: true })
  const seen = await getTournamentPage(db, host, game)
  expect(seen).toMatchObject({
    away: [ana.username],
    silent: [host.username, bo.username],
    counts: { registered: 0 },
  })
  // Joining after all takes it back.
  await manage.register(db, ana, game)
  expect((await getTournamentPage(db, host, game)).away).toEqual([])
  expect((await getTournamentPage(db, bo, game)).silent).toEqual([])
})
