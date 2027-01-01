import { db } from '#/db'
import { user } from '#/db/schema'
import type { Viewer } from '#/lib/auth/viewer'
import type { ClubValues } from '#/lib/clubs/schemas'
import { PRESETS } from '#/lib/tournaments/levels'
import { createTournament } from '#/lib/tournaments/manage.server'
import type { TournamentValues } from '#/lib/tournaments/schemas'

export const clubValues = (
  overrides: Partial<ClubValues> = {},
): ClubValues => ({
  name: 'League',
  description: null,
  visibility: 'unlisted',
  approval: false,
  locationId: null,
  discordWebhookUrl: null,
  ...overrides,
})

let next = 0

export async function createUser(
  name = 'player',
  options: { isAdmin?: boolean } = {},
): Promise<Viewer> {
  next += 1
  const username = `${name}-${next}`
  await db.insert(user).values({
    id: username,
    name: username,
    username,
    displayUsername: username,
    email: `${username}@example.com`,
    role: options.isAdmin ? 'admin' : 'user',
  })
  return {
    id: username,
    username,
    image: null,
    isAdmin: options.isAdmin ?? false,
  }
}

export function tournamentValues(
  overrides: Partial<TournamentValues> = {},
): TournamentValues {
  return {
    name: 'Friday game',
    description: null,
    visibility: 'unlisted',
    startsAt: new Date(Date.now() + 3_600_000),
    timeZone: 'Europe/Brussels',
    signUpOpensAt: null,
    clubId: null,
    seasonId: null,
    locationId: null,
    currency: 'EUR',
    buyInCents: 2000,
    bountyType: 'none',
    bountyCents: 0,
    startingStack: 10_000,
    levels: PRESETS[0].levels,
    lateRegLevels: 4,
    maxReentries: 1,
    maxRebuys: 0,
    rebuyCents: 0,
    rebuyChips: 0,
    addOnCents: 0,
    addOnChips: 0,
    maxPlayers: null,
    seatsPerTable: 9,
    payoutShares: null,
    ...overrides,
  }
}

export async function createGame(
  organizer: Viewer,
  overrides?: Partial<TournamentValues>,
) {
  const { id } = await createTournament(
    db,
    organizer,
    tournamentValues(overrides),
  )
  return id
}
