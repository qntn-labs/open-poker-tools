import { expect, it } from 'vitest'
import { emptyForm, toForm, toInput } from './form'
import type { TournamentForm } from './form'
import { tournamentSchema } from './schemas'

const save = (changes: Partial<TournamentForm>) =>
  tournamentSchema.safeParse(
    toInput({ ...emptyForm(), name: 'Friday', ...changes }),
  )

it('gives rebuys and the add-on the price and chips of the buy-in', () => {
  const saved = save({ maxRebuys: '2', addOn: 'once', addOnPrice: '12.50' })
  expect(saved.data).toMatchObject({
    maxRebuys: 2,
    rebuyCents: 2000,
    rebuyChips: 10_000,
    addOnCents: 1250,
    addOnChips: 10_000,
  })
  if (!saved.data) return
  // Edited later, only the price that was typed in stays as it was.
  const edited = toInput({
    ...toForm(saved.data),
    buyIn: '30',
    startingStack: '5000',
  })
  expect(edited).toMatchObject({
    rebuyCents: 3000,
    rebuyChips: 5000,
    addOnCents: 1250,
    addOnChips: 5000,
  })
})

it('forgets the prices when they are switched off', () => {
  expect(save({ rebuyPrice: '5', addOnPrice: '5' }).data).toMatchObject({
    maxRebuys: 0,
    rebuyCents: 0,
    rebuyChips: 0,
    addOnCents: 0,
    addOnChips: 0,
  })
})

it('refuses to sell zero chips', () => {
  const paths = save({
    maxRebuys: '1',
    rebuyChips: '0',
    addOn: 'once',
    addOnChips: '0',
  }).error?.issues.map((issue) => issue.path[0])
  expect(paths).toContain('addOnChips')
  expect(save({ maxRebuys: '1', rebuyChips: '0' }).success).toBe(false)
})

it('refuses rebuys that could never be used', () => {
  const { error } = save({ maxRebuys: '1', lateRegLevels: '0' })
  expect(error?.issues[0]).toMatchObject({
    path: ['maxRebuys'],
    message: 'Rebuys need late sign-up of at least 1 level',
  })
})
