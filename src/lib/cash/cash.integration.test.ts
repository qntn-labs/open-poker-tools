import { expect, it } from 'vitest'
import { db } from '#/db'
import { leaveEverything } from '#/lib/account/delete-account.server'
import * as clubs from '#/lib/clubs/clubs.server'
import { listMyResults } from '#/lib/results/results.server'
import { clubValues, createUser } from '#/test/fixtures'
import * as cash from './cash.server'

const values = {
  name: 'Cash game',
  stakes: '1/2',
  startsAt: new Date(),
  currency: 'EUR' as const,
  buyInCents: 5000,
}

it('runs an evening, and only ends it when the money adds up', async () => {
  const [host, ana] = [await createUser('host'), await createUser('ana')]
  const { id: clubId } = await clubs.createClub(db, host, clubValues())
  await clubs.joinClub(db, ana, clubId)
  await clubs.addClubGuest(db, host, clubId, 'Bo')
  const { id } = await cash.saveCashGame(db, host, { clubId }, values)
  const known = await cash.listCashPeople(db, host, id)
  expect(known.map((person) => person.name)).toContain('Bo')
  const add = async (userId: string | null, name: string) =>
    (await cash.addCashPlayer(db, host, id, { userId, name })).id
  const her = await add(ana.id, ana.username)
  const bo = await add(null, 'Bo')
  await expect(add(null, 'bo')).rejects.toThrow('already in this game')
  const move = (playerId: string, kind: 'buyIn' | 'cashOut', cents: number) =>
    cash.moveCash(db, host, { playerId, kind, cents })
  const end = (ended = true) => cash.endCashGame(db, host, id, ended)

  await expect(move(her, 'cashOut', 100)).rejects.toThrow('not in play')
  await expect(end()).rejects.toThrow('Nobody has bought in')
  await move(her, 'buyIn', 5000)
  await move(bo, 'buyIn', 5000)
  await move(bo, 'buyIn', 2000)
  await expect(end()).rejects.toThrow('Cash everyone out first')
  await move(bo, 'cashOut', 0)
  await move(her, 'cashOut', 11_500)
  await expect(end()).rejects.toThrow('€5 is missing')

  const page = async () => await cash.getCashGame(db, ana, id)
  const [first] = (await page()).players
  const [bought, out] = first?.moves ?? []
  await expect(
    cash.undoCashMove(db, host, her, bought?.id ?? 0),
  ).rejects.toThrow('Undo their cash-out first')
  await cash.undoCashMove(db, host, her, out?.id ?? 0)
  await move(her, 'cashOut', 12_000)
  expect(await page()).toMatchObject({
    can: { manage: false, run: false },
    transfers: [{ from: bo, to: her, cents: 7000 }],
  })
  expect(await listMyResults(db, ana)).toEqual([])
  await end()
  await expect(move(bo, 'buyIn', 100)).rejects.toThrow('has ended')
  expect(await listMyResults(db, ana)).toMatchObject([
    { kind: 'cash', id, spentCents: 5000, wonCents: 12_000 },
  ])

  // A guest with an account now gets this evening too.
  const real = await createUser('bo')
  const [guest] = (await clubs.getClubPage(db, host, clubId)).guests
  await clubs.linkClubGuest(db, host, guest?.id ?? '', real.username)
  expect(await listMyResults(db, real)).toMatchObject([{ spentCents: 7000 }])
  // Without their account, the others still add up.
  await leaveEverything(db, ana.id)
  expect((await cash.getCashGame(db, host, id)).players).toMatchObject([
    { name: 'Deleted player', netCents: 7000 },
    { netCents: -7000 },
  ])
})
