import { z } from 'zod'
import { discordWebhookSchema } from '#/lib/notifications/schemas'
import { VISIBILITIES } from '#/lib/tournaments/permissions'
import { nameSchema, optionalText } from '#/lib/tournaments/schemas'

export const seriesSchema = z.object({
  name: nameSchema,
  description: optionalText(2000),
  visibility: z.enum(VISIBILITIES),
  locationId: z.uuid().nullable(),
  discordWebhookUrl: discordWebhookSchema,
})

export type SeriesValues = z.output<typeof seriesSchema>
