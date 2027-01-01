import { expect, it } from 'vitest'
import { db } from '#/db'
import { parseCards } from '#/lib/poker/cards'
import { createUser } from '#/test/fixtures'
import type { Hand } from './engine'
import {
  createHand,
  deleteHand,
  getHand,
  listHands,
  updateHand,
} from './hands.server'
import { saveHandSchema } from './schemas'

const player = (name: string, cards: string | null = null) => ({
  name,
  stack: 1000,
  cards: cards ? parseCards(cards) : null,
  mucked: false,
})
const hand: Hand = {
  smallBlind: 50,
  bigBlind: 100,
  ante: 0,
  hero: 0,
  players: [player('Ana', 'AsAh'), player('Bruno')],
  actions: [{ type: 'raise', to: 250 }, { type: 'fold' }],
  board: [],
}
const values = { title: 'Aces', note: null, hand }

it('keeps a hand private until its owner shares it', async () => {
  const owner = await createUser('ana')
  const other = await createUser('bruno')
  const { id } = await createHand(db, owner, values)

  expect(await getHand(db, owner, id)).toMatchObject({ hand, isOwner: true })
  await expect(getHand(db, other, id)).rejects.toThrow('not found')
  await expect(getHand(db, null, id)).rejects.toThrow('not found')
  await expect(updateHand(db, other, id, { shared: true })).rejects.toThrow(
    'not found',
  )

  await updateHand(db, owner, id, { shared: true })
  expect(await getHand(db, null, id)).toMatchObject({
    title: 'Aces',
    isOwner: false,
  })
  expect(await listHands(db, other)).toEqual([])
})

it('only lets the owner delete a hand', async () => {
  const owner = await createUser('ana')
  const { id } = await createHand(db, owner, values)
  await deleteHand(db, await createUser('bruno'), id)
  expect(await listHands(db, owner)).toHaveLength(1)
  await deleteHand(db, owner, id)
  expect(await listHands(db, owner)).toEqual([])
})

it('only saves finished hands that follow the rules', () => {
  const accepts = (changes: Partial<Hand>) =>
    saveHandSchema.safeParse({ ...values, hand: { ...hand, ...changes } })
      .success
  expect(accepts({})).toBe(true)
  expect(accepts({ actions: [{ type: 'call' }] })).toBe(false)
  expect(
    accepts({ actions: [{ type: 'raise', to: 120 }, { type: 'fold' }] }),
  ).toBe(false)
  expect(accepts({ hero: 2 })).toBe(false)
  expect(
    accepts({ players: [player('Ana', 'AsAh'), player('Bruno', 'AsKh')] }),
  ).toBe(false)
})
