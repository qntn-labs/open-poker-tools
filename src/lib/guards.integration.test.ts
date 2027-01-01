import { globSync, readFileSync } from 'node:fs'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { db } from '#/db'
import * as schema from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import * as hands from '#/lib/hands/hands.server'
import * as library from '#/lib/library/library.server'
import * as push from '#/lib/notifications/push.server'
import * as cash from '#/lib/cash/cash.server'
import * as clubs from '#/lib/clubs/clubs.server'
import { DEFAULT_SCORING } from '#/lib/clubs/scoring'
import * as live from '#/lib/tournaments/live.server'
import * as manage from '#/lib/tournaments/manage.server'
import * as people from '#/lib/tournaments/people.server'
import * as seating from '#/lib/tournaments/seating.server'
import { getTournamentPage, loadField } from '#/lib/tournaments/view.server'
import { createGame, createUser, tournamentValues } from '#/test/fixtures'

/** Answer visitors too. What they return to whom is tested next to each. */
const OPEN = {
  getViewer: 'withViewer',
  getHome: 'withViewer',
  getTournamentPage: 'withViewer',
  getClubPage: 'withViewer',
  getSeasonClub: 'withViewer',
  getHand: 'withViewer',
  // The screen code is the key.
  getDisplay: null,
  // A public key.
  getPushKey: null,
}
/** Need an account, and take no id: they only reach the viewer's own things. */
const OWN = [
  'getAccount',
  'saveAvatar',
  'removeAvatar',
  'getHands',
  'saveHand',
  'getLocations',
  'getStructures',
  'getClubs',
  'getTournaments',
  'getManagedClubs',
  'subscribePush',
  'getMyResults',
  'getMutedAlerts',
  'setAlert',
]

const place = {
  name: 'Home',
  address: '1 St',
  city: null,
  postcode: null,
  clubId: null,
}
const league = {
  name: 'League',
  description: null,
  visibility: 'private' as const,
  approval: true,
  locationId: null,
  discordWebhookUrl: null,
}
const evening = {
  name: 'Cash game',
  stakes: '1/2',
  startsAt: new Date(),
  currency: 'EUR' as const,
  buyInCents: 5000,
}
const endpoint = (viewer: Viewer) => `https://fcm.googleapis.com/${viewer.id}`

/** An account with one of everything, and a game being played. */
async function createWorld(name: string) {
  const host = await createUser(name)
  const member = await createUser(`${name}-member`)
  const invitee = await createUser(`${name}-invitee`)
  const location = await library.saveLocation(db, host, null, place)
  const structure = await library.saveStructure(db, host, null, {
    name: 'Turbo',
    levels: tournamentValues().levels,
    clubId: null,
  })
  const { id: clubId } = await clubs.createClub(db, host, {
    ...league,
    locationId: location.id,
  })
  await clubs.addClubMember(db, host, clubId, member.username)
  const asking = await createUser(`${name}-asking`)
  const { inviteCode } = await clubs.getClubPage(db, host, clubId)
  await clubs.joinClub(db, asking, clubId, inviteCode ?? '')
  const season = await clubs.createSeason(db, host, clubId, { name: '2027' })
  await clubs.addClubGuest(db, host, clubId, 'Regular')
  const [regular] = (await clubs.getClubPage(db, host, clubId)).guests
  const otherClub = await clubs.createClub(db, host, league)
  await clubs.addClubMember(db, host, otherClub.id, member.username)
  const { id: cashId } = await cash.saveCashGame(db, host, { clubId }, evening)
  const { id: cashPlayerId } = await cash.addCashPlayer(db, host, cashId, {
    userId: null,
    name: 'Cash guest',
  })
  const buyIn = { playerId: cashPlayerId, kind: 'buyIn' as const, cents: 5000 }
  await cash.moveCash(db, host, buyIn)
  const cashPage = await cash.getCashGame(db, host, cashId)
  const id = await createGame(host, {
    visibility: 'members',
    clubId,
    maxPlayers: 4,
    maxRebuys: 1,
    rebuyCents: 1000,
    rebuyChips: 5000,
  })
  const players: string[] = []
  for (const guest of ['Ana', 'Bo', 'Cy', 'Di', 'Waiting'])
    players.push((await people.addGuest(db, host, id, guest)).id)
  const [first = '', second = '', third = '', unpaid = '', waiting = ''] =
    players
  for (const player of [first, second, third])
    await live.buyIn(db, host, player)
  await seating.draw(db, host, id)
  await people.linkGuest(db, host, second, host.username)
  await live.controlClock(db, host, id, { type: 'start' })
  await live.buyChips(db, host, first, 'rebuy', 0)
  await live.eliminate(db, host, third, null)
  await manage.invite(db, host, id, invitee.username)
  await push.subscribe(db, host, {
    endpoint: endpoint(host),
    keys: { p256dh: 'a', auth: 'b' },
  })
  const hand = await hands.createHand(db, host, {
    title: 'Bluff',
    note: null,
    hand: {
      smallBlind: 1,
      bigBlind: 2,
      ante: 0,
      players: [],
      hero: 0,
      actions: [],
      board: [],
    },
  })
  const [tournament] = await db
    .select()
    .from(schema.tournaments)
    .where(eq(schema.tournaments.id, id))
  if (!tournament) throw new Error('The game was just created')
  const field = await loadField(db, tournament)
  return {
    host,
    member,
    invitee,
    locationId: location.id,
    structureId: structure.id,
    clubId,
    cashId,
    cashPlayerId,
    cashMoveId: cashPage.players[0]?.moves[0]?.id ?? 0,
    otherClubId: otherClub.id,
    asking,
    seasonId: season.id,
    guestId: regular?.id ?? '',
    id,
    first,
    second,
    /** A guest who was given an account. */
    linked: second,
    unpaid,
    waiting,
    handId: hand.id,
    eliminationId: field.lastElimination?.id ?? 0,
    purchaseId:
      field.players.find((p) => p.id === first)?.lastPurchase?.id ?? 0,
  }
}
type World = Awaited<ReturnType<typeof createWorld>>

/** Everything that someone could change through an id that is not theirs. */
const everything = () =>
  Promise.all(
    [
      schema.tournaments,
      schema.tournamentOrganizers,
      schema.tournamentPlayers,
      schema.tournamentInvitations,
      schema.entries,
      schema.eliminations,
      schema.chipPurchases,
      schema.dealShares,
      schema.results,
      schema.clubs,
      schema.clubMembers,
      schema.clubRequests,
      schema.clubGuests,
      schema.seasons,
      schema.tournamentDeclines,
      schema.cashGames,
      schema.cashPlayers,
      schema.cashMoves,
      schema.locations,
      schema.structures,
      schema.hands,
      schema.pushSubscriptions,
    ].map(async (table) =>
      (await db.select().from(table)).map((row) => JSON.stringify(row)).sort(),
    ),
  )

/** What only an organizer may do, by server function. */
const organizerOnly = (by: Viewer, to: World) => ({
  saveTournament: () =>
    manage.updateTournament(db, by, to.id, tournamentValues()),
  cancelTournament: () => manage.cancelTournament(db, by, to.id),
  restoreTournament: () => manage.restoreTournament(db, by, to.id),
  deleteTournament: () => manage.deleteTournament(db, by, to.id),
  invite: () => manage.invite(db, by, to.id, by.username),
  removeInvitation: () => manage.removeInvitation(db, by, to.id, to.invitee.id),
  addGuest: () => people.addGuest(db, by, to.id, 'Guest'),
  getKnownPeople: () => people.listKnownPeople(db, by, to.id),
  addKnownPlayer: () => people.addKnownPlayer(db, by, to.id, to.member.id),
  getGuestGames: () => people.listGuestGames(db, by, to.unpaid),
  linkGuest: () => people.linkGuest(db, by, to.unpaid, by.username),
  unlinkPlayer: () => people.unlinkPlayer(db, by, to.linked),
  removePlayer: () => manage.removePlayerAsOrganizer(db, by, to.unpaid),
  addOrganizer: () => manage.addOrganizer(db, by, to.id, by.username),
  removeOrganizer: () => manage.removeOrganizer(db, by, to.id, to.host.id),
  admitFromWaitlist: () => live.admitFromWaitlist(db, by, to.waiting),
  buyIn: () => live.buyIn(db, by, to.unpaid),
  undoBuyIn: () => live.undoBuyIn(db, by, to.second),
  buyChips: () => live.buyChips(db, by, to.second, 'rebuy', 0),
  undoBuyChips: () => live.undoBuyChips(db, by, to.first, to.purchaseId),
  eliminate: () => live.eliminate(db, by, to.first, null),
  undoElimination: () => live.undoElimination(db, by, to.id, to.eliminationId),
  correctKnockout: () =>
    live.correctKnockout(db, by, {
      id: to.id,
      eliminationId: to.eliminationId,
      change: { byPlayerId: to.first },
    }),
  controlClock: () => live.controlClock(db, by, to.id, { type: 'pause' }),
  finish: () => live.finish(db, by, to.id),
  makeDeal: () =>
    live.makeDeal(db, by, {
      id: to.id,
      totalCents: 7000,
      stacks: [to.first, to.second].map((playerId) => ({
        playerId,
        chips: null,
      })),
    }),
  reopen: () => live.reopen(db, by, to.id),
  drawSeats: () => seating.draw(db, by, to.id),
  movePlayer: () =>
    seating.movePlayer(db, by, { playerId: to.first, table: 1, seat: 9 }),
  breakTable: () => seating.breakTable(db, by, to.id, 1),
  saveClub: () => clubs.updateClub(db, by, to.clubId, league),
  deleteClub: () => clubs.deleteClub(db, by, to.clubId),
  addClubMember: () =>
    clubs.addClubMember(db, by, to.clubId, to.invitee.username),
  setClubRole: () =>
    clubs.setClubRole(db, by, to.clubId, to.member.id, 'organizer'),
  saveCashGame: () => cash.saveCashGame(db, by, { id: to.cashId }, evening),
  deleteCashGame: () => cash.deleteCashGame(db, by, to.cashId),
  getCashPeople: () => cash.listCashPeople(db, by, to.cashId),
  addCashPlayer: () =>
    cash.addCashPlayer(db, by, to.cashId, { userId: null, name: 'Guest' }),
  removeCashPlayer: () => cash.removeCashPlayer(db, by, to.cashPlayerId),
  moveCash: () =>
    cash.moveCash(db, by, {
      playerId: to.cashPlayerId,
      kind: 'buyIn',
      cents: 100,
    }),
  undoCashMove: () => cash.undoCashMove(db, by, to.cashPlayerId, to.cashMoveId),
  endCashGame: () => cash.endCashGame(db, by, to.cashId, true),
  resetInvite: () => clubs.resetInvite(db, by, to.clubId),
  answerRequest: () =>
    clubs.answerRequest(db, by, to.clubId, to.asking.id, 'accept'),
  addClubGuest: () => clubs.addClubGuest(db, by, to.clubId, 'Guest'),
  removeClubGuest: () => clubs.removeClubGuest(db, by, to.guestId),
  linkClubGuest: () => clubs.linkClubGuest(db, by, to.guestId, by.username),
  createSeason: () =>
    clubs.createSeason(db, by, to.clubId, { name: 'Mine now' }),
  updateSeason: () =>
    clubs.updateSeason(db, by, to.seasonId, {
      name: 'Mine now',
      scoring: DEFAULT_SCORING,
    }),
  endSeason: () => clubs.endSeason(db, by, to.seasonId, true),
  deleteSeason: () => clubs.deleteSeason(db, by, to.seasonId),
  moveSeason: () => clubs.moveSeason(db, by, to.seasonId, to.otherClubId),
  removeClubMember: () => clubs.removeClubMember(db, by, to.clubId, to.host.id),
})

/** What people do for themselves, here with the id of something hidden. */
const ownerOnly = (by: Viewer, to: World) => ({
  register: () => manage.register(db, by, to.id),
  declineGame: () => manage.decline(db, by, to.id),
  unregister: () => manage.unregister(db, by, to.id),
  getCashGame: () => cash.getCashGame(db, by, to.cashId),
  getClubPlayer: () => clubs.getClubPlayer(db, by, to.clubId, to.host.id),
  joinClub: () => clubs.joinClub(db, by, to.clubId),
  saveLocation: () => library.saveLocation(db, by, to.locationId, place),
  saveStructure: () =>
    library.saveStructure(db, by, to.structureId, {
      name: 'Mine now',
      levels: tournamentValues().levels,
      clubId: null,
    }),
  updateHandDetails: () =>
    hands.updateHand(db, by, to.handId, { title: 'Mine now', note: null }),
  shareHand: () => hands.updateHand(db, by, to.handId, { shared: true }),
})

/** These answer nothing, whether or not there was something to delete. */
const silent = (by: Viewer, to: World) => ({
  deleteLocation: () => library.deleteLocation(db, by, to.locationId),
  deleteStructure: () => library.deleteStructure(db, by, to.structureId),
  deleteHand: () => hands.deleteHand(db, by, to.handId),
  withdrawRequest: () => clubs.withdrawRequest(db, by, to.clubId),
  unsubscribePush: () => push.unsubscribe(db, by, endpoint(to.host)),
})

let mine: World
let theirs: World
beforeAll(async () => {
  mine = await createWorld('mine')
  theirs = await createWorld('theirs')
})

it('guards every server function, and tests each that takes an id', () => {
  const guards = new Map(
    globSync('src/**/*.{ts,tsx}')
      .filter((file) => !file.includes('.test.'))
      .flatMap((file) =>
        readFileSync(file, 'utf8')
          .split(/^(?=export const |const )/m)
          .filter((code) => /^[^\n]*= createServerFn\(/.test(code))
          .map((code): [string, string | null] => [
            /const (\w+)/.exec(code)?.[1] ?? file,
            /^ {2}\.middleware\(\[(\w+)\]\)/m.exec(code)?.[1] ?? null,
          ]),
      ),
  )
  const tested = Object.keys({
    ...organizerOnly(mine.host, theirs),
    ...ownerOnly(mine.host, theirs),
    ...silent(mine.host, theirs),
  })
  // A new server function belongs in one of the lists above.
  expect(Object.fromEntries(guards)).toEqual({
    ...OPEN,
    getUsers: 'requireAdmin',
    ...Object.fromEntries(
      [...OWN, ...tested].map((name) => [name, 'requireViewer']),
    ),
  })
})

describe('an id that belongs to someone else', () => {
  it('opens nothing for an organizer of another game', async () => {
    const before = await everything()
    const by = mine.host
    for (const [name, attempt] of Object.entries({
      ...organizerOnly(by, theirs),
      ...ownerOnly(by, theirs),
      leaveClub: () => clubs.removeClubMember(db, by, theirs.clubId, by.id),
      declineInvitation: () =>
        manage.removeInvitation(db, by, theirs.id, by.id),
      getTournamentPage: () => getTournamentPage(db, by, theirs.id),
      getSeasonClub: () => clubs.findSeasonClub(db, by, theirs.seasonId),
      getClubPage: () => clubs.getClubPage(db, by, theirs.clubId),
      getHand: () => hands.getHand(db, by, theirs.handId),
    }))
      await expect(attempt(), name).rejects.toThrow('not found')
    for (const attempt of Object.values(silent(by, theirs))) await attempt()
    expect(await everything()).toEqual(before)
  })

  it('changes nothing for a member who may look but does not organize', async () => {
    const before = await everything()
    for (const [name, attempt] of Object.entries(
      organizerOnly(theirs.member, theirs),
    ))
      await expect(attempt(), name).rejects.toThrow('Only an organizer')
    expect(await everything()).toEqual(before)
  })

  it('lets the floor run a game, and nothing more', async () => {
    const world = await createWorld('floor')
    const { host, member: floor, clubId, id } = world
    await clubs.setClubRole(db, host, clubId, floor.id, 'floor')
    const page = await getTournamentPage(db, floor, id)
    expect(page.can).toMatchObject({ manage: false, run: true, play: true })
    const running = [
      'addGuest',
      'getKnownPeople',
      'addKnownPlayer',
      'removePlayer',
      'admitFromWaitlist',
      'buyIn',
      'undoBuyIn',
      'buyChips',
      'undoBuyChips',
      'eliminate',
      'undoElimination',
      'correctKnockout',
      'controlClock',
      'finish',
      'makeDeal',
      'reopen',
      'drawSeats',
      'movePlayer',
      'breakTable',
      'saveCashGame',
      'getCashPeople',
      'addCashPlayer',
      'removeCashPlayer',
      'moveCash',
      'undoCashMove',
      'endCashGame',
    ]
    const before = await everything()
    for (const [name, attempt] of Object.entries(organizerOnly(floor, world)))
      if (!running.includes(name))
        await expect(attempt(), name).rejects.toThrow('Only an organizer')
    expect(await everything()).toEqual(before)
    await live.controlClock(db, floor, id, { type: 'pause' })
    await live.buyIn(db, floor, world.unpaid)
    await live.eliminate(db, floor, world.first, null)
  })

  it('cannot be mixed into a game or club of your own', async () => {
    const before = await everything()
    const by = mine.host
    const values = tournamentValues({ visibility: 'private' })
    const attempts = {
      place: () =>
        manage.createTournament(db, by, {
          ...values,
          locationId: theirs.locationId,
        }),
      moveSeason: () => clubs.moveSeason(db, by, mine.seasonId, theirs.clubId),
      season: () =>
        manage.createTournament(db, by, {
          ...values,
          clubId: mine.clubId,
          seasonId: theirs.seasonId,
        }),
      sharedPlace: () =>
        library.saveLocation(db, by, null, { ...place, clubId: theirs.clubId }),
      club: () =>
        manage.createTournament(db, by, {
          ...values,
          clubId: theirs.clubId,
        }),
      clubPlace: () =>
        clubs.createClub(db, by, {
          ...league,
          locationId: theirs.locationId,
        }),
      moveClubPlace: () =>
        clubs.updateClub(db, by, mine.clubId, {
          ...league,
          locationId: theirs.locationId,
        }),
      cashGame: () =>
        cash.saveCashGame(db, by, { clubId: theirs.clubId }, evening),
      cashPlayer: () =>
        cash.addCashPlayer(db, by, mine.cashId, {
          userId: theirs.host.id,
          name: 'Them',
        }),
      cashMove: () =>
        cash.undoCashMove(db, by, mine.cashPlayerId, theirs.cashMoveId),
      knockout: () => live.eliminate(db, by, mine.first, theirs.first),
      elimination: () =>
        live.undoElimination(db, by, mine.id, theirs.eliminationId),
      correction: () =>
        live.correctKnockout(db, by, {
          id: mine.id,
          eliminationId: theirs.eliminationId,
          change: { move: 'earlier' },
        }),
      hitter: () =>
        live.correctKnockout(db, by, {
          id: mine.id,
          eliminationId: mine.eliminationId,
          change: { byPlayerId: theirs.first },
        }),
      purchase: () => live.undoBuyChips(db, by, mine.first, theirs.purchaseId),
      deal: () =>
        live.makeDeal(db, by, {
          id: mine.id,
          totalCents: 7000,
          stacks: [mine.first, theirs.first].map((playerId) => ({
            playerId,
            chips: null,
          })),
        }),
    }
    for (const [name, attempt] of Object.entries(attempts))
      await expect(attempt(), name).rejects.toThrow(
        /own locations|organizer of the club|season of this club|not found|join the club first|still in|in the meantime/,
      )
    // These only look inside your own game or club.
    await manage.removeInvitation(db, by, mine.id, theirs.invitee.id)
    await manage
      .removeOrganizer(db, by, mine.id, theirs.host.id)
      .catch(() => {})
    await clubs.setClubRole(db, by, mine.clubId, theirs.member.id, 'organizer')
    await clubs.removeClubMember(db, by, mine.clubId, theirs.member.id)
    expect(await everything()).toEqual(before)
  })
})

it('does not name the private club of an open game to others', async () => {
  const { host, member, clubId } = theirs
  const id = await createGame(host, { clubId })
  const seen = async (viewer: Viewer | null) => {
    const page = await getTournamentPage(db, viewer, id)
    return [page.club?.id ?? null, page.tournament.clubId]
  }
  expect(await seen(member)).toEqual([clubId, clubId])
  expect(await seen(mine.host)).toEqual([null, null])
  expect(await seen(null)).toEqual([null, null])
})
