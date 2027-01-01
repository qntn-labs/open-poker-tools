import { z } from 'zod'
import { discordWebhookSchema } from '#/lib/notifications/schemas'
import { nameSchema, optionalText } from '#/lib/tournaments/schemas'
import { CLUB_VISIBILITIES } from './roles'

export const clubSchema = z.object({
  name: nameSchema,
  description: optionalText(2000),
  visibility: z.enum(CLUB_VISIBILITIES),
  approval: z.boolean(),
  locationId: z.uuid().nullable(),
  discordWebhookUrl: discordWebhookSchema,
})
export type ClubValues = z.output<typeof clubSchema>

export const inviteSchema = z.string().max(64).optional()
/** A season, a year or everything: see `listPeriods`. */
export const periodSchema = z.string().max(64).optional()
