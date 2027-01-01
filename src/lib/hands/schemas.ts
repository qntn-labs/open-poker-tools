import { z } from 'zod'
import { nameSchema, optionalText } from '#/lib/tournaments/schemas'
import { replay } from './engine'

/** How many hands the list shows. Older ones keep their own page. */
export const LATEST_HANDS = 200

const chips = z.int('Enter a whole number').max(1_000_000_000, 'Too many chips')
const card = z.int().min(0).max(51)

export const handSchema = z
  .object({
    smallBlind: chips.min(0),
    bigBlind: chips.min(1, 'Enter the big blind'),
    ante: chips.min(0),
    players: z
      .array(
        z.object({
          name: z.string().trim().max(40),
          stack: chips.min(1, 'Every player needs chips'),
          cards: z.array(card).length(2).nullable(),
          mucked: z.boolean(),
        }),
      )
      .min(2)
      .max(9),
    hero: z.int().min(0),
    actions: z
      .array(
        z.discriminatedUnion('type', [
          z.object({ type: z.literal('fold') }),
          z.object({ type: z.literal('call') }),
          z.object({ type: z.literal('raise'), to: chips.min(1) }),
        ]),
      )
      .max(300),
    board: z.array(card).max(5),
  })
  .refine((hand) => hand.smallBlind <= hand.bigBlind, {
    message: 'The small blind cannot be more than the big blind',
  })
  .refine((hand) => hand.hero < hand.players.length, {
    message: 'Choose your seat',
  })
  .refine(
    (hand) => {
      const cards = [
        ...hand.board,
        ...hand.players.flatMap((player) => player.cards ?? []),
      ]
      return new Set(cards).size === cards.length
    },
    { message: 'A card is used twice' },
  )

/** Only hands that were played to the end, by the rules, can be saved. */
const finishedHandSchema = handSchema.refine(
  (hand) => {
    try {
      return replay(hand).next.type === 'done'
    } catch {
      return false
    }
  },
  { message: 'This hand is not finished' },
)

export const saveHandSchema = z.object({
  title: nameSchema,
  note: optionalText(2000),
  hand: finishedHandSchema,
})
export type SaveHandValues = z.output<typeof saveHandSchema>

export const handDetailsSchema = saveHandSchema.omit({ hand: true })
export type HandDetails = z.output<typeof handDetailsSchema>
