import { z } from 'zod'
import type { Hand } from './engine'
import { handSchema } from './schemas'

/** The form before a hand starts, as it was typed. */
const setupSchema = z.object({
  players: z.int().min(2).max(9),
  hero: z.int().min(0).max(8),
  smallBlind: z.string(),
  bigBlind: z.string(),
  ante: z.string(),
  stack: z.string(),
  /** By position. An empty stack is the same as everyone's. */
  names: z.array(z.string()),
  stacks: z.array(z.string()),
  cards: z.array(z.int().min(0).max(51)).max(2),
})
export type Setup = z.output<typeof setupSchema>

export const EMPTY_SETUP: Setup = {
  players: 6,
  hero: 5,
  smallBlind: '50',
  bigBlind: '100',
  ante: '0',
  stack: '10000',
  names: [],
  stacks: [],
  cards: [],
}

/** What is kept on the phone, so a reload does not lose a hand. */
const draftSchema = z.object({
  setup: setupSchema,
  hand: handSchema.nullable(),
})
export type Draft = z.output<typeof draftSchema>

export function parseDraft(text: string | null): Draft | null {
  try {
    return draftSchema.safeParse(JSON.parse(text ?? 'null')).data ?? null
  } catch {
    return null
  }
}

/** "10,000" to 10000. Anything else than digits is not a number. */
function chips(text: string) {
  const digits = text.replaceAll(/[\s,]/g, '')
  return /^\d+$/.test(digits) ? Number(digits) : Number.NaN
}

export function startHand(
  setup: Setup,
  heroName: string,
): { hand: Hand } | { error: string } {
  const parsed = handSchema.safeParse({
    smallBlind: chips(setup.smallBlind),
    bigBlind: chips(setup.bigBlind),
    ante: chips(setup.ante || '0'),
    hero: setup.hero,
    players: Array.from({ length: setup.players }, (_, index) => ({
      name: setup.names[index] || (index === setup.hero ? heroName : ''),
      stack: chips(setup.stacks[index] || setup.stack),
      cards:
        index === setup.hero && setup.cards.length === 2 ? setup.cards : null,
      mucked: false,
    })),
    actions: [],
    board: [],
  })
  return parsed.success
    ? { hand: parsed.data }
    : { error: parsed.error.issues[0]?.message ?? 'Check the form' }
}
