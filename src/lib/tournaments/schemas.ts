import { z } from 'zod'
import { isTimeZone } from '#/lib/notifications/alerts'
import { levelsSchema } from './levels'
import { FULL_SHARE } from './payouts'
import { VISIBILITIES } from './permissions'
import { PURCHASE_KINDS } from './purchases'

export const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD'] as const

/** The most chips one player can have: what the database can store. */
const MAX_CHIPS = 2_000_000_000

export const idSchema = z.object({ id: z.uuid() })
export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Enter a name')
  .max(80, 'Use at most 80 characters')
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters`)
    .transform((value) => value || null)
    .nullable()

const cents = z
  .number('Enter an amount')
  .int()
  .min(0, 'Enter an amount of 0 or more')
  .max(100_000_00, 'Enter a lower amount')

const extraChips = z
  .number('Enter a number of chips')
  .int()
  .min(0, 'Enter a number of chips')
  .max(100_000_000)

const payoutSharesSchema = z
  .array(z.number().int().min(1, 'Every paid place needs a share'))
  .min(1)
  .max(100)
  .refine(
    (shares) => shares.reduce((sum, share) => sum + share, 0) === FULL_SHARE,
    { message: 'The shares must add up to 100%' },
  )
  .refine(
    (shares) =>
      shares.every((share, i) => i === 0 || share <= (shares[i - 1] ?? 0)),
    { message: 'A lower place cannot be paid more than a higher one' },
  )

export const tournamentSchema = z
  .object({
    name: nameSchema,
    description: optionalText(2000),
    visibility: z.enum(VISIBILITIES),
    startsAt: z.coerce.date('Choose a date and time'),
    timeZone: z.string().max(60).refine(isTimeZone).nullable(),
    signUpOpensAt: z.coerce.date('Choose a date and time').nullable(),
    clubId: z.uuid().nullable(),
    seasonId: z.uuid().nullable(),
    locationId: z.uuid().nullable(),
    currency: z.enum(CURRENCIES),
    buyInCents: cents,
    bountyType: z.enum(['none', 'fixed', 'progressive']),
    bountyCents: cents,
    startingStack: z
      .number('Enter a starting stack')
      .int()
      .min(1, 'Enter a starting stack')
      .max(100_000_000),
    levels: levelsSchema,
    lateRegLevels: z.number('Enter a number').int().min(0).max(100),
    maxReentries: z.number('Enter a number').int().min(0).max(20),
    maxRebuys: z.number('Enter a number').int().min(0).max(20),
    rebuyCents: cents,
    rebuyChips: extraChips,
    addOnCents: cents,
    addOnChips: extraChips,
    maxPlayers: z
      .number('Enter a number')
      .int()
      .min(2, 'Allow at least 2 players')
      .max(1000)
      .nullable(),
    seatsPerTable: z
      .number('Enter a number')
      .int()
      .min(2, 'A table needs at least 2 seats')
      .max(10, 'A table has at most 10 seats'),
    payoutShares: payoutSharesSchema.nullable(),
  })
  .refine(
    ({ signUpOpensAt, startsAt }) =>
      signUpOpensAt === null || signUpOpensAt < startsAt,
    { message: 'Open sign-up before the start', path: ['signUpOpensAt'] },
  )
  .refine((value) => value.visibility !== 'members' || value.clubId !== null, {
    message: 'Choose a club, or let others see the game',
    path: ['visibility'],
  })
  .refine((value) => value.bountyType === 'none' || value.bountyCents > 0, {
    message: 'Enter the bounty',
    path: ['bountyCents'],
  })
  .refine(
    (value) =>
      value.bountyType === 'none' || value.bountyCents <= value.buyInCents,
    {
      message: 'The bounty is part of the buy-in, so it cannot be higher',
      path: ['bountyCents'],
    },
  )
  .refine((value) => value.maxRebuys === 0 || value.lateRegLevels > 0, {
    message: 'Rebuys need late entry of at least 1 level',
    path: ['maxRebuys'],
  })
  .refine((value) => value.maxRebuys === 0 || value.rebuyChips > 0, {
    message: 'Enter a number of chips',
    path: ['rebuyChips'],
  })
  .transform((value) => ({
    ...value,
    bountyCents: value.bountyType === 'none' ? 0 : value.bountyCents,
  }))

export type TournamentInput = z.input<typeof tournamentSchema>
export type TournamentValues = z.output<typeof tournamentSchema>

export const playerSchema = z.object({ playerId: z.uuid() })
export const eliminateSchema = z.object({
  playerId: z.uuid(),
  byPlayerId: z.uuid().nullable(),
})
export const correctKnockoutSchema = z.object({
  id: z.uuid(),
  eliminationId: z.number().int(),
  change: z.union([
    z.object({ byPlayerId: z.uuid().nullable() }),
    z.object({ move: z.enum(['earlier', 'later']) }),
  ]),
})
export type KnockoutCorrection = z.infer<typeof correctKnockoutSchema>
export const dealSchema = z.object({
  id: z.uuid(),
  /** What the organizer saw being split. */
  totalCents: z.number().int().min(1),
  /** Everyone who is left. Without chips the split is even. */
  stacks: z
    .array(
      z.object({
        playerId: z.uuid(),
        chips: z
          .number('Count the chips')
          .int()
          .min(1, 'Everyone still in has chips')
          .max(MAX_CHIPS)
          .nullable(),
      }),
    )
    .min(2)
    .max(1000)
    .refine(
      (stacks) =>
        stacks.every(({ chips }) => chips === null) ||
        stacks.every(({ chips }) => chips !== null),
      { message: 'Count the chips of every player' },
    ),
})
export type Deal = z.infer<typeof dealSchema>
export const buyChipsSchema = z.object({
  playerId: z.uuid(),
  kind: z.enum(PURCHASE_KINDS),
  already: z.number().int().min(0),
})
export const undoBuyChipsSchema = z.object({
  playerId: z.uuid(),
  purchaseId: z.number().int(),
})
export const moveSchema = z.object({
  playerId: z.uuid(),
  table: z.number().int().min(1).max(100),
  seat: z.number().int().min(1).max(10),
})
export const usernameInput = z.object({
  id: z.uuid(),
  username: z.string().trim().min(1, 'Enter a username').max(32),
})
export const guestSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1, 'Enter a name').max(40, 'Use a shorter name'),
})
export const linkGuestSchema = z.object({
  playerId: z.uuid(),
  username: z.string().trim().min(1, 'Enter a username').max(32),
  /** The same guest in other games. */
  others: z.array(z.uuid()).max(500),
})
export const clockActionSchema = z.object({
  id: z.uuid(),
  action: z.discriminatedUnion('type', [
    z.object({
      type: z.literal('start'),
      /** The game is played now, not on the day it was planned for. */
      playedNow: z.boolean().optional(),
    }),
    z.object({ type: z.literal('pause') }),
    z.object({ type: z.literal('goTo'), level: z.number().int().min(0) }),
    z.object({
      type: z.literal('addTime'),
      ms: z.number().int().min(-3_600_000).max(3_600_000),
    }),
  ]),
})
