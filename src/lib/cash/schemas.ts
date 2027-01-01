import { z } from 'zod'
import { CURRENCIES, nameSchema, optionalText } from '#/lib/tournaments/schemas'
import { MOVE_KINDS } from './cash'

const cents = z
  .number('Enter an amount, such as 20 or 12.50')
  .int()
  .min(0)
  .max(10_000_000, 'This amount is too large')

export const cashGameSchema = z.object({
  name: nameSchema,
  stakes: optionalText(40),
  startsAt: z.date('Choose a date and time'),
  currency: z.enum(CURRENCIES),
  buyInCents: cents,
})
export type CashGameValues = z.output<typeof cashGameSchema>

export const moveSchema = z
  .object({
    playerId: z.uuid(),
    kind: z.enum(MOVE_KINDS),
    cents,
  })
  .refine((move) => move.kind === 'cashOut' || move.cents > 0, {
    message: 'Enter how much they buy in for',
    path: ['cents'],
  })
