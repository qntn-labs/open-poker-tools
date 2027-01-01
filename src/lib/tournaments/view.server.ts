import { asc, eq } from 'drizzle-orm'
import type { Db, Tx } from '#/db'
import {
  chipPurchases,
  clubMembers,
  clubs,
  dealShares,
  eliminations,
  entries,
  locations,
  seasons,
  tournamentDeclines,
  tournamentInvitations,
  tournamentOrganizers,
  tournamentPlayers,
  tournaments,
  user,
} from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'
import { loadVisible } from './access.server'
import type { Tournament } from './access.server'
import { isLateRegOpen, readClock } from './clock'
import { calculatePayouts, defaultPayoutShares } from './payouts'
import {
  canDecline,
  canManage,
  canRegister,
  canRun,
  canSeePlayers,
  isSignUpOpen,
} from './permissions'
import { purchasesOpen } from './purchases'
import { adviseSeating } from './seating'
import type { Seated } from './seating'
import { calculateStandings } from './standings'

/** Matches no row, for a join that is not needed. */
const NO_ID = '00000000-0000-0000-0000-000000000000'

/** Reads everyone in a tournament and works out places and money. */
export async function loadField(db: Db | Tx, tournament: Tournament) {
  const [players, entryRows, eliminationRows, purchases, dealRows] =
    await Promise.all([
      db
        .select({
          id: tournamentPlayers.id,
          userId: tournamentPlayers.userId,
          guestName: tournamentPlayers.guestName,
          username: user.displayUsername,
          fallbackName: user.name,
          image: user.image,
          status: tournamentPlayers.status,
          createdAt: tournamentPlayers.createdAt,
        })
        .from(tournamentPlayers)
        .leftJoin(user, eq(user.id, tournamentPlayers.userId))
        .where(eq(tournamentPlayers.tournamentId, tournament.id))
        .orderBy(asc(tournamentPlayers.createdAt), asc(tournamentPlayers.id)),
      db
        .select({
          id: entries.id,
          playerId: entries.playerId,
          number: entries.number,
          tableNumber: entries.tableNumber,
          seatNumber: entries.seatNumber,
        })
        .from(entries)
        .where(eq(entries.tournamentId, tournament.id)),
      db
        .select({
          id: eliminations.id,
          entryId: eliminations.entryId,
          byPlayerId: eliminations.byPlayerId,
        })
        .from(eliminations)
        .where(eq(eliminations.tournamentId, tournament.id))
        .orderBy(asc(eliminations.id)),
      db
        .select({
          id: chipPurchases.id,
          playerId: entries.playerId,
          entryNumber: entries.number,
          kind: chipPurchases.kind,
          cents: chipPurchases.cents,
          chips: chipPurchases.chips,
        })
        .from(chipPurchases)
        .innerJoin(entries, eq(entries.id, chipPurchases.entryId))
        .where(eq(chipPurchases.tournamentId, tournament.id))
        .orderBy(asc(chipPurchases.id)),
      tournament.status === 'finished'
        ? db
            .select({
              playerId: dealShares.playerId,
              chips: dealShares.chips,
              prizeCents: dealShares.prizeCents,
            })
            .from(dealShares)
            .where(eq(dealShares.tournamentId, tournament.id))
        : [],
    ])

  const standings = new Map(
    calculateStandings({
      players,
      entries: entryRows,
      eliminations: eliminationRows,
      bounty: { type: tournament.bountyType, cents: tournament.bountyCents },
      deal: dealRows,
    }).map((standing) => [standing.playerId, standing]),
  )
  const poolCents =
    entryRows.length * (tournament.buyInCents - tournament.bountyCents) +
    purchases.reduce((sum, purchase) => sum + purchase.cents, 0)
  const chipsInPlay =
    entryRows.length * tournament.startingStack +
    purchases.reduce((sum, purchase) => sum + purchase.chips, 0)
  const planned = calculatePayouts(
    poolCents,
    tournament.payoutShares ?? defaultPayoutShares(entryRows.length),
    new Set(entryRows.map((entry) => entry.playerId)).size,
  )
  // A deal replaces the prizes of the players who made it.
  const deal = dealRows
    .map((row) => ({ ...row, place: standings.get(row.playerId)?.place ?? 1 }))
    .toSorted((a, b) => a.place - b.place || b.prizeCents - a.prizeCents)
  const payouts = [
    ...deal.map((share) => share.prizeCents),
    ...planned.slice(deal.length),
  ]
  const dealt = new Map(deal.map((share) => [share.playerId, share.prizeCents]))

  const out = new Set(eliminationRows.map((row) => row.entryId))
  const seated: Seated[] = entryRows.flatMap((entry) =>
    entry.tableNumber === null || entry.seatNumber === null || out.has(entry.id)
      ? []
      : [
          {
            playerId: entry.playerId,
            table: entry.tableNumber,
            seat: entry.seatNumber,
          },
        ],
  )
  const seats = new Map(seated.map((seat) => [seat.playerId, seat]))

  const purchasesOf = Map.groupBy(purchases, (purchase) => purchase.playerId)

  const field = players.map((player) => {
    const standing = standings.get(player.id)
    if (!standing) throw new Error('Every player has a standing')
    const bought = purchasesOf.get(player.id) ?? []
    // Of this entry only: once they re-enter, undo takes back the re-entry.
    const last = bought.findLast(
      (purchase) => purchase.entryNumber === standing.entries,
    )
    return {
      id: player.id,
      userId: player.userId,
      name:
        player.guestName ?? player.username ?? player.fallbackName ?? 'Player',
      image: player.image,
      isGuest: player.userId === null,
      status: player.status,
      state: standing.state,
      table: seats.get(player.id)?.table ?? null,
      seat: seats.get(player.id)?.seat ?? null,
      place: standing.place,
      entries: standing.entries,
      rebuys: bought.filter((purchase) => purchase.kind === 'rebuy').length,
      addOns: bought.filter((purchase) => purchase.kind === 'addOn').length,
      lastPurchase: last ? { id: last.id, kind: last.kind } : null,
      knockouts: standing.knockouts,
      bountyCents: standing.bountyCents,
      prizeCents:
        dealt.get(player.id) ??
        (standing.place ? (payouts[standing.place - 1] ?? 0) : 0),
    }
  })

  return {
    players: field,
    entryRows,
    seated,
    lastElimination: eliminationRows.at(-1) ?? null,
    knockouts: eliminationRows.flatMap(({ id, entryId, byPlayerId }) => {
      const entry = entryRows.find((row) => row.id === entryId)
      return entry
        ? [{ id, playerId: entry.playerId, entry: entry.number, byPlayerId }]
        : []
    }),
    payouts,
    deal:
      deal.length > 0
        ? {
            byChips: deal.every((share) => share.chips !== null),
            /** Of the first payouts. Players can share a place. */
            places: deal.map((share) => share.place),
          }
        : null,
    poolCents,
    chipsInPlay,
    counts: {
      // Once it is over, someone who never came did not play.
      registered: field.filter(
        (p) =>
          p.status === 'registered' &&
          (tournament.status !== 'finished' || p.state !== 'absent'),
      ).length,
      waitlisted: field.filter((p) => p.status === 'waitlisted').length,
      entries: entryRows.length,
      playing: field.filter((p) => p.state === 'playing').length,
    },
  }
}

export function clockState(tournament: Tournament) {
  return {
    level: tournament.clockLevel,
    elapsedMs: tournament.clockElapsedMs,
    runningSince: tournament.clockRunningSince,
  }
}

export function lateRegOpen(tournament: Tournament, now = new Date()) {
  const { level } = readClock(tournament.levels, clockState(tournament), now)
  return isLateRegOpen(tournament.levels, level, tournament.lateRegLevels)
}

export function openPurchases(tournament: Tournament, now = new Date()) {
  const { level } = readClock(tournament.levels, clockState(tournament), now)
  return purchasesOpen(tournament.levels, level, tournament.lateRegLevels)
}

export async function getTournamentPage(
  db: Db,
  viewer: Viewer | null,
  id: string,
) {
  const { tournament, relation } = await loadVisible(db, viewer, id)
  const manage = canManage(relation)
  const run = canRun(relation)
  const [field, [place], [partOf], organizers, invitations, away, members] =
    await Promise.all([
      loadField(db, tournament),
      tournament.locationId
        ? db
            .select()
            .from(locations)
            .where(eq(locations.id, tournament.locationId))
        : [],
      tournament.clubId
        ? db
            .select({
              id: clubs.id,
              name: clubs.name,
              visibility: clubs.visibility,
              season: seasons.name,
            })
            .from(clubs)
            .leftJoin(seasons, eq(seasons.id, tournament.seasonId ?? NO_ID))
            .where(eq(clubs.id, tournament.clubId))
        : [],
      db
        .select({
          id: user.id,
          name: user.name,
          username: user.displayUsername,
        })
        .from(tournamentOrganizers)
        .innerJoin(user, eq(user.id, tournamentOrganizers.userId))
        .where(eq(tournamentOrganizers.tournamentId, id))
        .orderBy(asc(tournamentOrganizers.createdAt)),
      manage
        ? db
            .select({
              userId: user.id,
              name: user.name,
              username: user.displayUsername,
            })
            .from(tournamentInvitations)
            .innerJoin(user, eq(user.id, tournamentInvitations.userId))
            .where(eq(tournamentInvitations.tournamentId, id))
            .orderBy(asc(tournamentInvitations.createdAt))
        : [],
      db
        .select({
          userId: user.id,
          name: user.name,
          username: user.displayUsername,
        })
        .from(tournamentDeclines)
        .innerJoin(user, eq(user.id, tournamentDeclines.userId))
        .where(eq(tournamentDeclines.tournamentId, id))
        .orderBy(asc(tournamentDeclines.createdAt)),
      manage && tournament.clubId && tournament.status === 'scheduled'
        ? db
            .select({
              userId: user.id,
              name: user.name,
              username: user.displayUsername,
            })
            .from(clubMembers)
            .innerJoin(user, eq(user.id, clubMembers.userId))
            .where(eq(clubMembers.clubId, tournament.clubId))
            .orderBy(asc(clubMembers.createdAt))
        : [],
    ])

  const seePlayers = canSeePlayers(tournament.visibility, relation)
  const now = new Date()
  const open = lateRegOpen(tournament, now)
  const lastEntry = field.entryRows.find(
    (entry) => entry.id === field.lastElimination?.entryId,
  )
  const lastOut = field.players.find((p) => p.id === lastEntry?.playerId)
  // A home address is only for the people who are coming.
  const seeAddress =
    run ||
    relation.registered ||
    relation.invited ||
    (relation.clubMember && relation.vetted)
  // A private club does not exist for others, also when a game in it is open.
  const seeClub =
    manage || relation.clubMember || partOf?.visibility !== 'private'
  const answered = new Set(
    [...field.players, ...away, ...invitations].map((one) => one.userId),
  )
  const { displayCode, ...details } = tournament
  const named = (person: { name: string; username: string | null }) =>
    person.username ?? person.name

  return {
    tournament: {
      ...details,
      clubId: seeClub ? details.clubId : null,
      seasonId: seeClub ? details.seasonId : null,
    },
    displayCode: run ? displayCode : null,
    clock: clockState(tournament),
    lateRegOpen: open,
    /** Whoever joins now waits for a place. */
    full:
      tournament.maxPlayers !== null &&
      field.counts.registered >= tournament.maxPlayers,
    purchasesOpen: openPurchases(tournament, now),
    location: place
      ? {
          name: place.name,
          city: place.city,
          address: seeAddress
            ? [place.address, place.postcode, place.city]
                .filter(Boolean)
                .join(', ')
            : null,
        }
      : null,
    club:
      partOf && seeClub
        ? { id: partOf.id, name: partOf.name, season: partOf.season }
        : null,
    organizers: relation.signedIn
      ? organizers.map((person) => ({ id: person.id, name: named(person) }))
      : [],
    invitations: invitations.map((person) => ({
      userId: person.userId,
      name: named(person),
    })),
    /** Who said they cannot make it. */
    away: seePlayers ? away.map(named) : [],
    /** Members of the club who have not said anything yet. */
    silent: members.filter((member) => !answered.has(member.userId)).map(named),
    declined: away.some((one) => one.userId === viewer?.id),
    players: seePlayers ? field.players : null,
    seatingAdvice:
      run && ['scheduled', 'running'].includes(tournament.status)
        ? adviseSeating(field.seated, tournament.seatsPerTable)
        : null,
    lastOut:
      run && field.lastElimination && lastOut
        ? {
            eliminationId: field.lastElimination.id,
            playerId: lastOut.id,
            name: lastOut.name,
            reentered: lastOut.state === 'playing',
          }
        : null,
    /** In the order they happened, for who can correct them. */
    knockouts: manage ? field.knockouts : [],
    counts: field.counts,
    payouts: field.payouts,
    deal: field.deal,
    poolCents: field.poolCents,
    chipsInPlay: field.chipsInPlay,
    can: {
      manage,
      run,
      decline: canDecline(tournament.status, relation),
      /** Whether the play can still change: not over, not called off. */
      play: run && ['scheduled', 'running'].includes(tournament.status),
      register: canRegister({ ...tournament, lateRegOpen: open }, relation),
    },
    me:
      field.players.find((p) => viewer !== null && p.userId === viewer.id) ??
      null,
    invited: relation.invited,
    signUpOpen: isSignUpOpen(tournament, now),
    serverNow: now,
  }
}

export type TournamentPage = Awaited<ReturnType<typeof getTournamentPage>>
export type FieldPlayer = Awaited<
  ReturnType<typeof loadField>
>['players'][number]

/** What the TV shows. Anyone with the code can see it, so it names nobody. */
export async function getDisplay(db: Db, code: string) {
  const [tournament] = await db
    .select()
    .from(tournaments)
    .where(eq(tournaments.displayCode, code.toUpperCase()))
  if (!tournament) {
    throw new AppError('No game has this screen code', 'missing')
  }
  const { counts, payouts, deal, poolCents, chipsInPlay } = await loadField(
    db,
    tournament,
  )
  return {
    name: tournament.name,
    status: tournament.status,
    currency: tournament.currency,
    levels: tournament.levels,
    lateRegLevels: tournament.lateRegLevels,
    startsAt: tournament.startsAt,
    clock: clockState(tournament),
    counts,
    payouts,
    deal,
    poolCents,
    chipsInPlay,
    serverNow: new Date(),
  }
}
