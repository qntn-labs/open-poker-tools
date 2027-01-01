import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import { CLUB_ROLES, CLUB_VISIBILITIES } from '#/lib/clubs/roles'
import { DEFAULT_SCORING } from '#/lib/clubs/scoring'
import type { Scoring } from '#/lib/clubs/scoring'
import type { Level } from '#/lib/tournaments/levels'
import type { PayoutShares } from '#/lib/tournaments/payouts'
import {
  TOURNAMENT_STATUSES,
  VISIBILITIES,
} from '#/lib/tournaments/permissions'
import { PURCHASE_KINDS } from '#/lib/tournaments/purchases'
import { user } from './auth'
import { timestamps } from './common'

export const visibilityEnum = pgEnum('visibility', VISIBILITIES)
export const tournamentStatusEnum = pgEnum(
  'tournament_status',
  TOURNAMENT_STATUSES,
)
export const clubVisibilityEnum = pgEnum('club_visibility', CLUB_VISIBILITIES)
export const clubRoleEnum = pgEnum('club_role', CLUB_ROLES)
export const bountyTypeEnum = pgEnum('bounty_type', [
  'none',
  'fixed',
  'progressive',
])
export const playerStatusEnum = pgEnum('player_status', [
  'registered',
  'waitlisted',
])
export const purchaseKindEnum = pgEnum('purchase_kind', PURCHASE_KINDS)

const instant = (name: string) => timestamp(name, { withTimezone: true })

export const locations = pgTable(
  'locations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** Every organizer of this club can use it. */
    clubId: uuid('club_id').references((): AnyPgColumn => clubs.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    address: text('address').notNull(),
    city: text('city'),
    postcode: text('postcode'),
    ...timestamps,
  },
  (table) => [
    index('locations_owner_idx').on(table.ownerId),
    index('locations_club_idx').on(table.clubId),
  ],
)

export const structures = pgTable(
  'structures',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** Every organizer of this club can use it. */
    clubId: uuid('club_id').references((): AnyPgColumn => clubs.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    levels: jsonb('levels').$type<Level[]>().notNull(),
    ...timestamps,
  },
  (table) => [
    index('structures_owner_idx').on(table.ownerId),
    index('structures_club_idx').on(table.clubId),
  ],
)

/** People who play together. Seasons, games and guests belong to one. */
export const clubs = pgTable('clubs', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  visibility: clubVisibilityEnum('visibility').notNull().default('unlisted'),
  /** Whether an organizer has to let new members in. */
  approval: boolean('approval').notNull().default(true),
  /** Part of the invite link. It also opens a private club. */
  inviteCode: text('invite_code').notNull().unique(),
  /** Anyone with this can post in the channel: only organizers may see it. */
  discordWebhookUrl: text('discord_webhook_url'),
  locationId: uuid('location_id').references((): AnyPgColumn => locations.id, {
    onDelete: 'set null',
  }),
  ...timestamps,
})

export const clubMembers = pgTable(
  'club_members',
  {
    clubId: uuid('club_id')
      .notNull()
      .references(() => clubs.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: clubRoleEnum('role').notNull().default('member'),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.clubId, table.userId] }),
    index('club_members_user_idx').on(table.userId),
  ],
)

/**
 * People who are not in the club: they asked to join, or were blocked. Apart
 * from the members, so nothing meant for members can reach them by mistake.
 */
export const clubRequests = pgTable(
  'club_requests',
  {
    clubId: uuid('club_id')
      .notNull()
      .references(() => clubs.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    blocked: boolean('blocked').notNull().default(false),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.clubId, table.userId] }),
    index('club_requests_user_idx').on(table.userId),
  ],
)

/** Regulars without an account. In a game they are a player with this name. */
export const clubGuests = pgTable(
  'club_guests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clubId: uuid('club_id')
      .notNull()
      .references(() => clubs.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** The name as it is compared, see `usernameKey`. */
    key: text('key').notNull(),
    ...timestamps,
  },
  (table) => [unique('club_guests_key_unique').on(table.clubId, table.key)],
)

export const seasons = pgTable(
  'seasons',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clubId: uuid('club_id')
      .notNull()
      .references(() => clubs.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    scoring: jsonb('scoring')
      .$type<Scoring>()
      .default(DEFAULT_SCORING)
      .notNull(),
    /** From here on there is a champion: whoever is first. */
    endedAt: instant('ended_at'),
    ...timestamps,
  },
  (table) => [index('seasons_club_idx').on(table.clubId)],
)

export const tournaments = pgTable(
  'tournaments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    description: text('description'),
    visibility: visibilityEnum('visibility').notNull().default('unlisted'),
    status: tournamentStatusEnum('status').notNull().default('scheduled'),
    startsAt: instant('starts_at').notNull(),
    /** The organizer's, for times in messages. Pages use the reader's own. */
    timeZone: text('time_zone'),
    /** Null opens sign-up right away. */
    signUpOpensAt: instant('sign_up_opens_at'),
    /** When each of these was sent, so that it goes out once. */
    signUpAnnouncedAt: instant('sign_up_announced_at'),
    dayReminderAt: instant('day_reminder_at'),
    hourReminderAt: instant('hour_reminder_at'),
    clubId: uuid('club_id').references(() => clubs.id, {
      onDelete: 'set null',
    }),
    /** A season of that club. */
    seasonId: uuid('season_id').references(() => seasons.id, {
      onDelete: 'set null',
    }),
    locationId: uuid('location_id').references(() => locations.id, {
      onDelete: 'set null',
    }),

    currency: text('currency').notNull().default('EUR'),
    /** What a player pays per entry. The bounty is part of it. */
    buyInCents: integer('buy_in_cents').notNull().default(0),
    bountyType: bountyTypeEnum('bounty_type').notNull().default('none'),
    bountyCents: integer('bounty_cents').notNull().default(0),
    startingStack: integer('starting_stack').notNull(),
    /** A copy, so editing a saved structure never changes a game. */
    levels: jsonb('levels').$type<Level[]>().notNull(),
    /** Levels during which players can still join or buy back in. */
    lateRegLevels: integer('late_reg_levels').notNull().default(0),
    maxReentries: integer('max_reentries').notNull().default(0),
    /** 0 means no rebuys. */
    maxRebuys: integer('max_rebuys').notNull().default(0),
    rebuyCents: integer('rebuy_cents').notNull().default(0),
    rebuyChips: integer('rebuy_chips').notNull().default(0),
    addOnCents: integer('add_on_cents').notNull().default(0),
    /** 0 means no add-on. */
    addOnChips: integer('add_on_chips').notNull().default(0),
    maxPlayers: integer('max_players'),
    seatsPerTable: integer('seats_per_table').notNull().default(9),
    /** Null follows the number of entries. */
    payoutShares: jsonb('payout_shares').$type<PayoutShares>(),

    clockLevel: integer('clock_level').notNull().default(0),
    clockElapsedMs: integer('clock_elapsed_ms').notNull().default(0),
    clockRunningSince: instant('clock_running_since'),
    startedAt: instant('started_at'),
    finishedAt: instant('finished_at'),
    /** Opens the TV screen without an account. */
    displayCode: text('display_code').notNull().unique(),
    ...timestamps,
  },
  (table) => [
    index('tournaments_club_idx').on(table.clubId),
    index('tournaments_season_idx').on(table.seasonId),
    check(
      'tournaments_bounty_within_buy_in',
      sql`${table.bountyCents} between 0 and ${table.buyInCents}`,
    ),
  ],
)

export const tournamentOrganizers = pgTable(
  'tournament_organizers',
  {
    tournamentId: uuid('tournament_id')
      .notNull()
      .references(() => tournaments.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.tournamentId, table.userId] }),
    index('tournament_organizers_user_idx').on(table.userId),
  ],
)

export const tournamentInvitations = pgTable(
  'tournament_invitations',
  {
    tournamentId: uuid('tournament_id')
      .notNull()
      .references(() => tournaments.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    invitedById: text('invited_by_id').references(() => user.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.tournamentId, table.userId] }),
    index('tournament_invitations_user_idx').on(table.userId),
  ],
)

/** People who said they cannot make it. */
export const tournamentDeclines = pgTable(
  'tournament_declines',
  {
    tournamentId: uuid('tournament_id')
      .notNull()
      .references(() => tournaments.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.tournamentId, table.userId] }),
    index('tournament_declines_user_idx').on(table.userId),
  ],
)

/** Someone in a tournament: an account, or a guest the organizer typed in. */
export const tournamentPlayers = pgTable(
  'tournament_players',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tournamentId: uuid('tournament_id')
      .notNull()
      .references(() => tournaments.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
    guestName: text('guest_name'),
    status: playerStatusEnum('status').notNull().default('registered'),
    ...timestamps,
  },
  (table) => [
    unique('tournament_players_user_unique').on(
      table.tournamentId,
      table.userId,
    ),
    index('tournament_players_user_idx').on(table.userId),
    check(
      'tournament_players_user_or_guest',
      sql`num_nonnulls(${table.userId}, ${table.guestName}) = 1`,
    ),
  ],
)

/** One buy-in. A re-entry is another row with the next number. */
export const entries = pgTable(
  'entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tournamentId: uuid('tournament_id')
      .notNull()
      .references(() => tournaments.id, { onDelete: 'cascade' }),
    playerId: uuid('player_id')
      .notNull()
      .references(() => tournamentPlayers.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    /** Null until seats are drawn. Kept after a knockout, for undo. */
    tableNumber: integer('table_number'),
    seatNumber: integer('seat_number'),
    ...timestamps,
  },
  (table) => [
    unique('entries_player_number_unique').on(table.playerId, table.number),
    index('entries_tournament_idx').on(table.tournamentId),
    check(
      'entries_whole_seat',
      sql`num_nulls(${table.tableNumber}, ${table.seatNumber}) in (0, 2)`,
    ),
  ],
)

/** A rebuy or an add-on: more chips for an entry that is still in play. */
export const chipPurchases = pgTable(
  'chip_purchases',
  {
    /** Also the order in which they were bought. */
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    tournamentId: uuid('tournament_id')
      .notNull()
      .references(() => tournaments.id, { onDelete: 'cascade' }),
    entryId: uuid('entry_id')
      .notNull()
      .references(() => entries.id, { onDelete: 'cascade' }),
    kind: purchaseKindEnum('kind').notNull(),
    /** Copies, so a new price never changes what someone already paid. */
    cents: integer('cents').notNull(),
    chips: integer('chips').notNull(),
    ...timestamps,
  },
  (table) => [
    index('chip_purchases_tournament_idx').on(table.tournamentId),
    index('chip_purchases_entry_idx').on(table.entryId),
  ],
)

export const eliminations = pgTable(
  'eliminations',
  {
    /** Also the order in which players went out. */
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    tournamentId: uuid('tournament_id')
      .notNull()
      .references(() => tournaments.id, { onDelete: 'cascade' }),
    entryId: uuid('entry_id')
      .notNull()
      .unique()
      .references(() => entries.id, { onDelete: 'cascade' }),
    byPlayerId: uuid('by_player_id').references(() => tournamentPlayers.id, {
      onDelete: 'set null',
    }),
    ...timestamps,
  },
  (table) => [index('eliminations_tournament_idx').on(table.tournamentId)],
)

/**
 * What the last players agreed on. Written when a deal ends the tournament and
 * removed when it is reopened.
 */
export const dealShares = pgTable(
  'deal_shares',
  {
    playerId: uuid('player_id')
      .primaryKey()
      .references(() => tournamentPlayers.id, { onDelete: 'cascade' }),
    tournamentId: uuid('tournament_id')
      .notNull()
      .references(() => tournaments.id, { onDelete: 'cascade' }),
    /** Null when the prizes were split evenly, without counting chips. */
    chips: integer('chips'),
    prizeCents: integer('prize_cents').notNull(),
    ...timestamps,
  },
  (table) => [index('deal_shares_tournament_idx').on(table.tournamentId)],
)

/** Written when a tournament finishes and removed when it is reopened. */
export const results = pgTable(
  'results',
  {
    playerId: uuid('player_id')
      .primaryKey()
      .references(() => tournamentPlayers.id, { onDelete: 'cascade' }),
    tournamentId: uuid('tournament_id')
      .notNull()
      .references(() => tournaments.id, { onDelete: 'cascade' }),
    place: integer('place').notNull(),
    entries: integer('entries').notNull(),
    knockouts: integer('knockouts').notNull(),
    prizeCents: integer('prize_cents').notNull(),
    bountyCents: integer('bounty_cents').notNull(),
    ...timestamps,
  },
  (table) => [index('results_tournament_idx').on(table.tournamentId)],
)
