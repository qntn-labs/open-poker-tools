import type { ClubVisibility } from '#/lib/clubs/roles'
import { moneyInput, parseMoney } from '#/lib/format'
import { PRESETS } from './levels'
import type { Level } from './levels'
import { FULL_SHARE } from './payouts'
import type { BountyType } from './standings'
import type { Visibility } from './permissions'
import type { TournamentInput } from './schemas'

/** The form as people type it: amounts and numbers stay text until saved. */
export type TournamentForm = {
  name: string
  description: string
  visibility: Visibility
  /** For a datetime-local input, in the organizer's own time zone. */
  startsAt: string
  /** Empty opens sign-up right away. */
  signUpOpensAt: string
  clubId: string
  seasonId: string
  locationId: string
  currency: TournamentInput['currency']
  buyIn: string
  bountyType: BountyType
  bounty: string
  startingStack: string
  levels: Level[]
  lateRegLevels: string
  maxReentries: string
  maxRebuys: string
  /** Left empty, the price and chips are those of the buy-in. */
  rebuyPrice: string
  rebuyChips: string
  addOn: 'none' | 'once'
  addOnPrice: string
  addOnChips: string
  maxPlayers: string
  seatsPerTable: string
  /** Percentages, such as "50, 30, 20". Empty follows the entries. */
  payouts: string
}

/** Next Friday at 19:00 is a better guess than now. */
function nextFriday() {
  const date = new Date()
  date.setDate(date.getDate() + ((5 - date.getDay() + 7) % 7 || 7))
  date.setHours(19, 0, 0, 0)
  return date
}

export function toLocalInput(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

export function emptyForm(): TournamentForm {
  const [preset] = PRESETS
  return {
    name: '',
    description: '',
    visibility: 'unlisted',
    startsAt: toLocalInput(nextFriday()),
    signUpOpensAt: '',
    clubId: '',
    seasonId: '',
    locationId: '',
    currency: 'EUR',
    buyIn: '20',
    bountyType: 'none',
    bounty: '',
    startingStack: String(preset.startingStack),
    levels: preset.levels,
    lateRegLevels: String(preset.lateRegLevels),
    maxReentries: '1',
    maxRebuys: '0',
    rebuyPrice: '',
    rebuyChips: '',
    addOn: 'none',
    addOnPrice: '',
    addOnChips: '',
    maxPlayers: '',
    seatsPerTable: '9',
    payouts: '',
  }
}

export function toForm(
  value: Omit<TournamentInput, 'startsAt' | 'signUpOpensAt'> & {
    startsAt: Date
    signUpOpensAt: Date | null
  },
): TournamentForm {
  // The same as the buy-in stays empty, so it follows when the buy-in changes.
  const ownPrice = (cents: number) =>
    cents === value.buyInCents ? '' : moneyInput(cents)
  const ownChips = (chips: number) =>
    chips === value.startingStack ? '' : String(chips)
  return {
    name: value.name,
    description: value.description ?? '',
    visibility: value.visibility,
    startsAt: toLocalInput(value.startsAt),
    signUpOpensAt: value.signUpOpensAt ? toLocalInput(value.signUpOpensAt) : '',
    clubId: value.clubId ?? '',
    seasonId: value.seasonId ?? '',
    locationId: value.locationId ?? '',
    currency: value.currency,
    buyIn: moneyInput(value.buyInCents),
    bountyType: value.bountyType,
    bounty: value.bountyCents ? moneyInput(value.bountyCents) : '',
    startingStack: String(value.startingStack),
    levels: value.levels,
    lateRegLevels: String(value.lateRegLevels),
    maxReentries: String(value.maxReentries),
    maxRebuys: String(value.maxRebuys),
    rebuyPrice: value.rebuyChips ? ownPrice(value.rebuyCents) : '',
    rebuyChips: value.rebuyChips ? ownChips(value.rebuyChips) : '',
    addOn: value.addOnChips ? 'once' : 'none',
    addOnPrice: value.addOnChips ? ownPrice(value.addOnCents) : '',
    addOnChips: value.addOnChips ? ownChips(value.addOnChips) : '',
    maxPlayers: value.maxPlayers ? String(value.maxPlayers) : '',
    seatsPerTable: String(value.seatsPerTable),
    payouts: (value.payoutShares ?? []).map((share) => share / 100).join(', '),
  }
}

// NaN makes the schema answer with that field's own message.
const number = (text: string) =>
  text.trim() === '' ? Number.NaN : Number(text)

const price = (text: string) => parseMoney(text) ?? Number.NaN

export function toInput(form: TournamentForm): TournamentInput {
  const buyIn = form.buyIn || '0'
  const rebuys = number(form.maxRebuys) !== 0
  const addOn = form.addOn === 'once'
  return {
    name: form.name,
    description: form.description,
    visibility: form.visibility,
    startsAt: new Date(form.startsAt),
    timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
    signUpOpensAt: form.signUpOpensAt ? new Date(form.signUpOpensAt) : null,
    clubId: form.clubId || null,
    seasonId: (form.clubId && form.seasonId) || null,
    locationId: form.locationId || null,
    currency: form.currency,
    buyInCents: price(buyIn),
    bountyType: form.bountyType,
    bountyCents: form.bountyType === 'none' ? 0 : price(form.bounty),
    startingStack: number(form.startingStack),
    levels: form.levels,
    lateRegLevels: number(form.lateRegLevels),
    maxReentries: number(form.maxReentries),
    maxRebuys: number(form.maxRebuys),
    rebuyCents: rebuys ? price(form.rebuyPrice || buyIn) : 0,
    rebuyChips: rebuys ? number(form.rebuyChips || form.startingStack) : 0,
    addOnCents: addOn ? price(form.addOnPrice || buyIn) : 0,
    // 0 chips would silently mean no add-on.
    addOnChips: addOn
      ? number(form.addOnChips || form.startingStack) || Number.NaN
      : 0,
    maxPlayers: form.maxPlayers.trim() ? number(form.maxPlayers) : null,
    seatsPerTable: number(form.seatsPerTable),
    payoutShares: form.payouts.trim()
      ? form.payouts
          .split(/[,;/\s]+/)
          .filter(Boolean)
          .map((share) => Math.round((Number(share) * FULL_SHARE) / 100))
      : null,
  }
}

/** Which box in the form a problem with the saved value belongs to. */
export const FIELD_OF: Partial<
  Record<keyof TournamentInput, keyof TournamentForm>
> = {
  buyInCents: 'buyIn',
  bountyCents: 'bounty',
  rebuyCents: 'rebuyPrice',
  addOnCents: 'addOnPrice',
  payoutShares: 'payouts',
}

/** What a game takes over from the club it is in. */
export function clubDefaults(
  club:
    | {
        id: string
        visibility: ClubVisibility
        locationId: string | null
        /** Newest first. */
        seasons: Array<{ id: string; endedAt: Date | null }>
      }
    | undefined,
  current: Pick<TournamentForm, 'locationId' | 'visibility'>,
): Pick<TournamentForm, 'clubId' | 'seasonId' | 'locationId' | 'visibility'> {
  const { visibility } = current
  return {
    clubId: club?.id ?? '',
    seasonId: club?.seasons.find((season) => !season.endedAt)?.id ?? '',
    locationId: current.locationId || (club?.locationId ?? ''),
    visibility:
      club?.visibility === 'private' && visibility === 'unlisted'
        ? 'members'
        : !club && visibility === 'members'
          ? 'unlisted'
          : visibility,
  }
}
