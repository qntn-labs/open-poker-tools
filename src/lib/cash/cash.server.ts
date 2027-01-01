import { asc, eq, inArray } from 'drizzle-orm'
import type { Db, Tx } from '#/db'
import { cashGames, cashMoves, cashPlayers, clubs, user } from '#/db/schema'
import { usernameKey } from '#/lib/auth/schemas'
import type { Viewer } from '#/lib/auth/viewer'
import { loadVisible } from '#/lib/clubs/access.server'
import { AppError } from '#/lib/errors'
import { formatMoney } from '#/lib/format'
import { loadKnown } from '#/lib/tournaments/people.server'
import { addUp, settle, standing } from './cash'
import type { MoveKind } from './cash'
import type { CashGameValues } from './schemas'

const missing = () => new AppError('Game not found', 'missing')
type CashGame = typeof cashGames.$inferSelect

/** Cash games are for the club only. The floor runs them like any game. */
async function clubAccess(db: Db | Tx, viewer: Viewer, clubId: string) {
  const { club, role, manage } = await loadVisible(db, viewer, clubId)
  if (!role && !manage) throw missing()
  return { club, can: { manage, run: manage || role === 'floor' } }
}

async function loadGame(db: Db | Tx, viewer: Viewer, id: string) {
  const [game] = await db.select().from(cashGames).where(eq(cashGames.id, id))
  if (!game) throw missing()
  // Someone outside a private club hears the same as for a wrong link.
  const access = await clubAccess(db, viewer, game.clubId).catch((error) => {
    throw error instanceof AppError ? missing() : error
  })
  return { game, ...access }
}

const organizersOnly = () =>
  new AppError('Only an organizer can do this', 'forbidden')

/** Every change locks the game, so that two phones cannot interleave. */
async function lockRun(tx: Tx, viewer: Viewer, id: string) {
  await tx
    .select({ id: cashGames.id })
    .from(cashGames)
    .where(eq(cashGames.id, id))
    .for('update')
  const found = await loadGame(tx, viewer, id)
  if (!found.can.run) throw organizersOnly()
  return found
}

async function lockOpen(tx: Tx, viewer: Viewer, id: string) {
  const { game } = await lockRun(tx, viewer, id)
  if (game.endedAt) {
    throw new AppError('This game has ended. Open it again to change it')
  }
  return game
}

async function lockPlayer(tx: Tx, viewer: Viewer, playerId: string) {
  const [found] = await tx
    .select({ gameId: cashPlayers.cashGameId })
    .from(cashPlayers)
    .where(eq(cashPlayers.id, playerId))
  if (!found) throw new AppError('Player not found', 'missing')
  const game = await lockOpen(tx, viewer, found.gameId)
  const moves = await tx
    .select()
    .from(cashMoves)
    .where(eq(cashMoves.playerId, playerId))
    .orderBy(asc(cashMoves.id))
  return { game, moves }
}

async function loadPlayers(db: Db | Tx, game: CashGame) {
  const rows = await db
    .select({
      id: cashPlayers.id,
      userId: cashPlayers.userId,
      guestName: cashPlayers.guestName,
      username: user.displayUsername,
      image: user.image,
    })
    .from(cashPlayers)
    .leftJoin(user, eq(user.id, cashPlayers.userId))
    .where(eq(cashPlayers.cashGameId, game.id))
    .orderBy(asc(cashPlayers.createdAt))
  const moves =
    rows.length > 0
      ? await db
          .select({
            id: cashMoves.id,
            playerId: cashMoves.playerId,
            kind: cashMoves.kind,
            cents: cashMoves.cents,
            at: cashMoves.createdAt,
          })
          .from(cashMoves)
          .where(
            inArray(
              cashMoves.playerId,
              rows.map((row) => row.id),
            ),
          )
          .orderBy(asc(cashMoves.id))
      : []
  return rows.map(({ guestName, username, ...row }) => {
    const own = moves.filter((move) => move.playerId === row.id)
    return {
      ...row,
      name: guestName ?? username ?? 'Player',
      moves: own,
      ...standing(own),
    }
  })
}

export async function getCashGame(db: Db, viewer: Viewer, id: string) {
  const { game, club, can } = await loadGame(db, viewer, id)
  const players = await loadPlayers(db, game)
  const totals = addUp(players)
  const done = totals.playing === 0 && totals.tableCents === 0
  return {
    game,
    club: { id: club.id, name: club.name },
    can,
    players,
    totals,
    transfers: done ? settle(players) : [],
  }
}
export type CashGamePage = Awaited<ReturnType<typeof getCashGame>>

export function saveCashGame(
  db: Db,
  viewer: Viewer,
  target: { id: string } | { clubId: string },
  values: CashGameValues,
) {
  return db.transaction(async (tx) => {
    if ('id' in target) {
      await lockRun(tx, viewer, target.id)
      await tx.update(cashGames).set(values).where(eq(cashGames.id, target.id))
      return { id: target.id }
    }
    const { clubId } = target
    const { can } = await clubAccess(tx, viewer, clubId)
    if (!can.run) throw organizersOnly()
    // Deleting the club waits until this is saved.
    await tx
      .select({ id: clubs.id })
      .from(clubs)
      .where(eq(clubs.id, clubId))
      .for('key share')
    const [created] = await tx
      .insert(cashGames)
      .values({ ...values, clubId })
      .returning({ id: cashGames.id })
    if (!created) throw new Error('Insert returned no game')
    return created
  })
}

export function deleteCashGame(db: Db, viewer: Viewer, id: string) {
  return db.transaction(async (tx) => {
    const { can } = await lockRun(tx, viewer, id)
    if (!can.manage) throw organizersOnly()
    await tx.delete(cashGames).where(eq(cashGames.id, id))
  })
}

export async function listCashPeople(db: Db, viewer: Viewer, id: string) {
  const { game, can } = await loadGame(db, viewer, id)
  if (!can.run) throw organizersOnly()
  return loadKnown(db, viewer, game)
}

export function addCashPlayer(
  db: Db,
  viewer: Viewer,
  id: string,
  person: { userId: string | null; name: string },
) {
  return db.transaction(async (tx) => {
    const game = await lockOpen(tx, viewer, id)
    const { userId, name } = person
    if (userId) {
      const known = await loadKnown(tx, viewer, game)
      if (!known.some((one) => one.userId === userId)) {
        throw new AppError('This person has to join the club first')
      }
    }
    const players = await loadPlayers(tx, game)
    const taken = players.some((player) =>
      userId
        ? player.userId === userId
        : usernameKey(player.name) === usernameKey(name),
    )
    if (taken) throw new AppError(`${name} is already in this game`)
    const [added] = await tx
      .insert(cashPlayers)
      .values({ cashGameId: id, userId, guestName: userId ? null : name })
      .returning({ id: cashPlayers.id })
    if (!added) throw new Error('Insert returned no player')
    return added
  })
}

/** Only someone who did not pay anything. */
export function removeCashPlayer(db: Db, viewer: Viewer, playerId: string) {
  return db.transaction(async (tx) => {
    const { moves } = await lockPlayer(tx, viewer, playerId)
    if (moves.length > 0) {
      throw new AppError('Undo what this player bought first')
    }
    await tx.delete(cashPlayers).where(eq(cashPlayers.id, playerId))
  })
}

export function moveCash(
  db: Db,
  viewer: Viewer,
  move: { playerId: string; kind: MoveKind; cents: number },
) {
  return db.transaction(async (tx) => {
    const { moves } = await lockPlayer(tx, viewer, move.playerId)
    if (move.kind === 'cashOut' && standing(moves).state !== 'playing') {
      throw new AppError('This player is not in play')
    }
    await tx.insert(cashMoves).values(move)
  })
}

/** Any buy-in or cash-out, as long as the rest still makes sense. */
export function undoCashMove(
  db: Db,
  viewer: Viewer,
  playerId: string,
  moveId: number,
) {
  return db.transaction(async (tx) => {
    const { moves } = await lockPlayer(tx, viewer, playerId)
    const index = moves.findIndex((move) => move.id === moveId)
    if (index === -1) throw new AppError('This was undone in the meantime')
    const rest = moves.toSpliced(index, 1)
    const broken = rest.some(
      (move, at) =>
        move.kind === 'cashOut' &&
        standing(rest.slice(0, at)).state !== 'playing',
    )
    if (broken) throw new AppError('Undo their cash-out first')
    await tx.delete(cashMoves).where(eq(cashMoves.id, moveId))
  })
}

/** The money has to add up first. Opening again is always possible. */
export function endCashGame(
  db: Db,
  viewer: Viewer,
  id: string,
  ended: boolean,
) {
  return db.transaction(async (tx) => {
    const { game } = await lockRun(tx, viewer, id)
    if (ended) {
      const { inCents, playing, tableCents } = addUp(
        await loadPlayers(tx, game),
      )
      if (inCents === 0) throw new AppError('Nobody has bought in yet')
      if (playing > 0) throw new AppError('Cash everyone out first')
      if (tableCents !== 0) {
        const amount = formatMoney(Math.abs(tableCents), game.currency)
        throw new AppError(
          tableCents > 0
            ? `${amount} is missing. Check the cash-outs`
            : `${amount} too much was cashed out. Check the amounts`,
        )
      }
    }
    await tx
      .update(cashGames)
      .set({ endedAt: ended ? new Date() : null })
      .where(eq(cashGames.id, id))
  })
}
