import { and, asc, desc, eq, gt } from 'drizzle-orm'
import type { Db, Tx } from '#/db'
import {
  chipPurchases,
  dealShares,
  eliminations,
  entries,
  results,
  tournamentPlayers,
  tournaments,
} from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import { AppError } from '#/lib/errors'
import { lockManaged, lockManagedPlayer } from './access.server'
import type { Tournament } from './access.server'
import { applyClockAction } from './clock'
import type { ClockAction } from './clock'
import { impossibleKnockout, isFinal, moveKnockout } from './knockouts'
import { splitPrizes } from './payouts'
import type { Deal, KnockoutCorrection } from './schemas'
import { purchasePrice, purchaseProblem } from './purchases'
import type { PurchaseKind } from './purchases'
import { toColumns } from './seating.server'
import { findSeat } from './seating'
import {
  clockState,
  lateRegOpen,
  loadField,
  openPurchases,
} from './view.server'

function assertRunning(tournament: Tournament) {
  if (tournament.status === 'scheduled') {
    throw new AppError('Start the game first')
  }
  if (tournament.status === 'finished') {
    throw new AppError('This game is finished')
  }
}

/** Only for a player who has bought in. */
function latestEntry<T extends { playerId: string; number: number }>(
  rows: T[],
  playerId: string,
) {
  return rows
    .filter((row) => row.playerId === playerId)
    .reduce((a, b) => (b.number > a.number ? b : a))
}

/** Takes a buy-in: the first one checks a player in, later ones re-enter. */
export function buyIn(db: Db, viewer: Viewer, playerId: string) {
  return db.transaction(async (tx) => {
    const { tournament, player } = await lockManagedPlayer(tx, viewer, playerId)
    if (tournament.status === 'finished') {
      throw new AppError('This game is finished')
    }
    if (player.status === 'waitlisted') {
      throw new AppError('This player is on the waiting list')
    }
    if (tournament.status === 'running' && !lateRegOpen(tournament)) {
      throw new AppError('Late entry is closed')
    }
    const field = await loadField(tx, tournament)
    const standing = field.players.find((other) => other.id === playerId)
    if (standing?.state === 'playing') {
      throw new AppError('This player is already playing')
    }
    const bought = standing?.entries ?? 0
    if (bought > tournament.maxReentries) {
      throw new AppError('This player has no re-entries left')
    }
    await tx.insert(entries).values({
      tournamentId: tournament.id,
      playerId,
      number: bought + 1,
      // Once seats are drawn, a late player gets one right away.
      ...(field.seated.length > 0 &&
        toColumns(findSeat(field.seated, tournament.seatsPerTable))),
    })
  })
}

/** Takes back a player's latest buy-in, unless they already went out on it. */
export function undoBuyIn(db: Db, viewer: Viewer, playerId: string) {
  return db.transaction(async (tx) => {
    const { tournament } = await lockManagedPlayer(tx, viewer, playerId)
    if (tournament.status === 'finished') {
      throw new AppError('This game is finished')
    }
    const [latest] = await tx
      .select({ id: entries.id, out: eliminations.id })
      .from(entries)
      .leftJoin(eliminations, eq(eliminations.entryId, entries.id))
      .where(eq(entries.playerId, playerId))
      .orderBy(desc(entries.number))
      .limit(1)
    if (!latest || latest.out !== null) {
      throw new AppError('This player is not in play')
    }
    const [purchase] = await tx
      .select({ id: chipPurchases.id })
      .from(chipPurchases)
      .where(eq(chipPurchases.entryId, latest.id))
      .limit(1)
    if (purchase) {
      throw new AppError('This player has bought more chips. Undo that first')
    }
    // A bounty won on this entry would go to someone who never played it.
    const [before] = await tx
      .select({ id: eliminations.id })
      .from(eliminations)
      .innerJoin(entries, eq(entries.id, eliminations.entryId))
      .where(eq(entries.playerId, playerId))
      .orderBy(desc(eliminations.id))
      .limit(1)
    const [knockout] = await tx
      .select({ id: eliminations.id })
      .from(eliminations)
      .where(
        and(
          eq(eliminations.byPlayerId, playerId),
          gt(eliminations.id, before?.id ?? 0),
        ),
      )
      .limit(1)
    if (knockout) {
      throw new AppError(
        'This player has knocked someone out since. Undo that first',
      )
    }
    await tx.delete(entries).where(eq(entries.id, latest.id))
  })
}

/**
 * Sells a rebuy or an add-on. `already` is how many of these the organizer saw
 * for this player, so a repeated tap or a second phone never charges twice.
 */
export function buyChips(
  db: Db,
  viewer: Viewer,
  playerId: string,
  kind: PurchaseKind,
  already: number,
) {
  return db.transaction(async (tx) => {
    const { tournament } = await lockManagedPlayer(tx, viewer, playerId)
    assertRunning(tournament)
    const { players, entryRows, counts } = await loadField(tx, tournament)
    const player = players.find((other) => other.id === playerId)
    if (!player) throw new Error('A locked player is in the field')
    if ((kind === 'rebuy' ? player.rebuys : player.addOns) !== already) {
      throw new AppError(
        'This was already recorded. Check before you try again',
      )
    }
    const problem = purchaseProblem(
      kind,
      tournament,
      player,
      openPurchases(tournament),
    )
    if (problem) throw new AppError(problem)
    if (counts.playing < 2) {
      throw new AppError('The last player standing has won')
    }
    await tx.insert(chipPurchases).values({
      tournamentId: tournament.id,
      entryId: latestEntry(entryRows, playerId).id,
      kind,
      ...purchasePrice(kind, tournament),
    })
  })
}

/** Takes back a player's latest rebuy or add-on, also once they are out. */
export function undoBuyChips(
  db: Db,
  viewer: Viewer,
  playerId: string,
  purchaseId: number,
) {
  return db.transaction(async (tx) => {
    const { tournament } = await lockManagedPlayer(tx, viewer, playerId)
    assertRunning(tournament)
    const { players } = await loadField(tx, tournament)
    const player = players.find((other) => other.id === playerId)
    if (player?.lastPurchase?.id !== purchaseId) {
      throw new AppError('This player’s chips changed in the meantime')
    }
    await tx.delete(chipPurchases).where(eq(chipPurchases.id, purchaseId))
  })
}

export function eliminate(
  db: Db,
  viewer: Viewer,
  playerId: string,
  byPlayerId: string | null,
) {
  return db.transaction(async (tx) => {
    const { tournament } = await lockManagedPlayer(tx, viewer, playerId)
    assertRunning(tournament)
    const { players, entryRows, counts } = await loadField(tx, tournament)
    const isPlaying = (id: string) =>
      players.some((player) => player.id === id && player.state === 'playing')

    if (!isPlaying(playerId)) throw new AppError('This player is already out')
    if (counts.playing < 2) {
      throw new AppError('The last player standing has won')
    }
    if (byPlayerId && (byPlayerId === playerId || !isPlaying(byPlayerId))) {
      throw new AppError('Choose a player who is still in')
    }
    await tx.insert(eliminations).values({
      tournamentId: tournament.id,
      entryId: latestEntry(entryRows, playerId).id,
      byPlayerId,
    })
  })
}

/** The knockouts in order, each with the player and which entry it ended. */
async function loadKnockouts(tx: Tx, tournamentId: string) {
  return tx
    .select({
      id: eliminations.id,
      playerId: entries.playerId,
      entry: entries.number,
      byPlayerId: eliminations.byPlayerId,
      entryId: eliminations.entryId,
      createdAt: eliminations.createdAt,
      table: entries.tableNumber,
      seat: entries.seatNumber,
    })
    .from(eliminations)
    .innerJoin(entries, eq(entries.id, eliminations.entryId))
    .where(eq(eliminations.tournamentId, tournamentId))
    .orderBy(asc(eliminations.id))
}

const knockoutsChanged = () =>
  new AppError('The knockouts changed in the meantime. Check them again')

/**
 * Brings back a player who did not go out after all. `eliminationId` is the
 * one the organizer was looking at, so two taps never undo two players.
 */
export function undoElimination(
  db: Db,
  viewer: Viewer,
  id: string,
  eliminationId: number,
) {
  return db.transaction(async (tx) => {
    const tournament = await lockManaged(tx, viewer, id)
    assertRunning(tournament)
    const order = await loadKnockouts(tx, id)
    const row = order.find((other) => other.id === eliminationId)
    if (!row) throw knockoutsChanged()
    const { players, seated } = await loadField(tx, tournament)
    if (!isFinal(players, row)) {
      throw new AppError('This player has re-entered. Undo the re-entry first')
    }
    await tx.delete(eliminations).where(eq(eliminations.id, row.id))
    // Their old seat, unless it is gone: taken, or its table was broken up.
    const free =
      (row.seat ?? 0) <= tournament.seatsPerTable &&
      seated.some((other) => other.table === row.table) &&
      !seated.some(
        (other) => other.table === row.table && other.seat === row.seat,
      )
    if (seated.length > 0 && !free) {
      await tx
        .update(entries)
        .set(toColumns(findSeat(seated, tournament.seatsPerTable)))
        .where(eq(entries.id, row.entryId))
    }
  })
}

/** Corrects who did a knockout or when it happened, also once the game is over. */
export function correctKnockout(
  db: Db,
  viewer: Viewer,
  { id, eliminationId, change }: KnockoutCorrection,
) {
  return db.transaction(async (tx) => {
    const tournament = await lockManaged(tx, viewer, id)
    if (tournament.status !== 'finished') assertRunning(tournament)
    const order = await loadKnockouts(tx, id)
    if (!order.some((row) => row.id === eliminationId)) throw knockoutsChanged()
    const { players } = await loadField(tx, tournament)
    const next =
      'move' in change
        ? moveKnockout(players, order, eliminationId, change.move)
        : order.map((row) =>
            row.id === eliminationId
              ? { ...row, byPlayerId: change.byPlayerId }
              : row,
          )
    if (!next) throw knockoutsChanged()
    const wrong = impossibleKnockout(players, next)
    if (wrong && 'byPlayerId' in change) {
      throw new AppError('Choose a player who was still in')
    }
    if (wrong) {
      const name = (playerId: string | null) =>
        players.find((player) => player.id === playerId)?.name ?? 'This player'
      throw new AppError(
        wrong.byPlayerId
          ? `${name(wrong.byPlayerId)} was out before ${name(wrong.playerId)}. Correct who knocked out ${name(wrong.playerId)} first`
          : `${name(wrong.playerId)} bought back in later than that`,
      )
    }
    if ('move' in change) {
      // The ids are the order. New ones also make a stale tap on another phone
      // fail, where it would have moved or undone someone else.
      await tx.delete(eliminations).where(eq(eliminations.tournamentId, id))
      await tx.insert(eliminations).values(
        next.map(({ entryId, byPlayerId, createdAt }) => ({
          tournamentId: id,
          entryId,
          byPlayerId,
          createdAt,
        })),
      )
    } else {
      await tx
        .update(eliminations)
        .set(change)
        .where(eq(eliminations.id, eliminationId))
    }
    if (tournament.status === 'finished') await saveResults(tx, tournament)
  })
}

export function controlClock(
  db: Db,
  viewer: Viewer,
  id: string,
  action: ClockAction,
) {
  return db.transaction(async (tx) => {
    const tournament = await lockManaged(tx, viewer, id)
    if (tournament.status === 'finished') {
      throw new AppError('This game is finished')
    }
    const now = new Date()
    const starting = tournament.status === 'scheduled'
    if (starting) {
      if (action.type !== 'start') {
        throw new AppError('Start the game first')
      }
      const { counts } = await loadField(tx, tournament)
      if (counts.playing < 2) {
        throw new AppError('Take at least two buy-ins first')
      }
    }
    const next = applyClockAction(
      tournament.levels,
      clockState(tournament),
      action,
      now,
    )
    await tx
      .update(tournaments)
      .set({
        clockLevel: next.level,
        clockElapsedMs: Math.round(next.elapsedMs),
        clockRunningSince: next.runningSince,
        ...(starting && { status: 'running' as const, startedAt: now }),
        ...(starting &&
          action.type === 'start' &&
          action.playedNow && { startsAt: now }),
      })
      .where(eq(tournaments.id, id))
  })
}

export function finish(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    const tournament = await lockManaged(tx, viewer, id)
    assertRunning(tournament)
    const { counts } = await loadField(tx, tournament)
    if (counts.playing !== 1) {
      throw new AppError('One player must be left before you can finish')
    }
    await close(tx, tournament)
  })
}

/** Ends the game: the last players split the prizes that are left. */
export function makeDeal(
  db: Db,
  viewer: Viewer,
  { id, totalCents, stacks }: Deal,
) {
  return db.transaction(async (tx) => {
    const tournament = await lockManaged(tx, viewer, id)
    assertRunning(tournament)
    const { players, payouts } = await loadField(tx, tournament)
    const playing = players.filter((player) => player.state === 'playing')
    if (playing.length < 2) {
      throw new AppError('The last player standing has won')
    }
    const counted = new Map(stacks.map((stack) => [stack.playerId, stack]))
    if (
      counted.size !== playing.length ||
      !playing.every((player) => counted.has(player.id))
    ) {
      throw new AppError(
        'The players changed in the meantime. Check the deal again',
      )
    }
    if (payouts.length === 0) {
      throw new AppError('There is no prize money to split')
    }
    const agreed = [...counted.values()]
    const left = payouts.slice(0, agreed.length)
    if (left.reduce((sum, prize) => sum + prize, 0) !== totalCents) {
      throw new AppError(
        'The prizes changed in the meantime. Check the deal again',
      )
    }
    const prizes = splitPrizes(
      left,
      agreed.map((stack) => stack.chips ?? 1),
    )
    await tx.insert(dealShares).values(
      agreed.map((stack, index) => ({
        ...stack,
        tournamentId: id,
        prizeCents: prizes[index] ?? 0,
      })),
    )
    await close(tx, tournament)
  })
}

/** Stops the clock and saves everyone's result. */
async function close(tx: Tx, tournament: Tournament) {
  const now = new Date()
  const stopped = applyClockAction(
    tournament.levels,
    clockState(tournament),
    { type: 'pause' },
    now,
  )
  const [finished] = await tx
    .update(tournaments)
    .set({
      status: 'finished',
      finishedAt: now,
      clockLevel: stopped.level,
      clockElapsedMs: Math.round(stopped.elapsedMs),
      clockRunningSince: null,
    })
    .where(eq(tournaments.id, tournament.id))
    .returning()
  if (!finished) throw new Error('The tournament is locked, so it exists')
  await saveResults(tx, finished)
}

/** Writes everyone's result, over what was saved before. */
async function saveResults(tx: Tx, tournament: Tournament) {
  const { players } = await loadField(tx, tournament)
  await tx.delete(results).where(eq(results.tournamentId, tournament.id))
  await tx.insert(results).values(
    players.flatMap((player) =>
      player.place === null
        ? []
        : [
            {
              playerId: player.id,
              tournamentId: tournament.id,
              place: player.place,
              entries: player.entries,
              knockouts: player.knockouts,
              prizeCents: player.prizeCents,
              bountyCents: player.bountyCents,
            },
          ],
    ),
  )
}

/** For a tournament that was finished too early. */
export function reopen(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    const tournament = await lockManaged(tx, viewer, id)
    if (tournament.status !== 'finished') {
      throw new AppError('This game is not finished')
    }
    await tx.delete(results).where(eq(results.tournamentId, id))
    await tx.delete(dealShares).where(eq(dealShares.tournamentId, id))
    await tx
      .update(tournaments)
      .set({ status: 'running', finishedAt: null })
      .where(eq(tournaments.id, id))
  })
}

/** Moves a waiting player into the field, even past the player limit. */
export function admitFromWaitlist(db: Db, viewer: Viewer, playerId: string) {
  return db.transaction(async (tx) => {
    const { tournament, player } = await lockManagedPlayer(tx, viewer, playerId)
    if (player.status === 'registered')
      return { id: tournament.id, promoted: [] }
    await tx
      .update(tournamentPlayers)
      .set({ status: 'registered' })
      .where(eq(tournamentPlayers.id, playerId))
    return { id: tournament.id, promoted: player.userId ? [player.userId] : [] }
  })
}
