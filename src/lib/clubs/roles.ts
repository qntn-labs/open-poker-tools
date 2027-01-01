/** Ordered from the most to the least they may do. */
export const CLUB_ROLES = ['organizer', 'floor', 'member'] as const
export type ClubRole = (typeof CLUB_ROLES)[number]

/** An unlisted club opens for anyone with its link, a private one does not. */
export const CLUB_VISIBILITIES = ['unlisted', 'private'] as const
export type ClubVisibility = (typeof CLUB_VISIBILITIES)[number]
