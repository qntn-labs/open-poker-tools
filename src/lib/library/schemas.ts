import { z } from 'zod'
import { levelsSchema } from '#/lib/tournaments/levels'
import { nameSchema, optionalText } from '#/lib/tournaments/schemas'

export const locationSchema = z.object({
  name: nameSchema,
  address: z.string().trim().min(1, 'Enter an address').max(200),
  city: optionalText(100),
  postcode: optionalText(20),
})
export const structureSchema = z.object({
  name: nameSchema,
  levels: levelsSchema,
})

export type LocationValues = z.output<typeof locationSchema>
export type StructureValues = z.output<typeof structureSchema>
