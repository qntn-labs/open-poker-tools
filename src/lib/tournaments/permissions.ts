/**
 * Nothing is ever listed for strangers: an unlisted game is for anyone who has
 * its link, a private one only for the people invited to it.
 */
export const VISIBILITIES = ['unlisted', 'private'] as const
export type Visibility = (typeof VISIBILITIES)[number]

export const TOURNAMENT_STATUSES = [
  'scheduled',
  'running',
  'finished',
  'canceled',
] as const
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number]

/** Everything about a viewer that decides what they may do. */
export type Relation = {
  signedIn: boolean
  siteAdmin: boolean
  /** Organizes this tournament, or the series it belongs to. */
  organizer: boolean
  registered: boolean
  invited: boolean
  /**
   * Belongs to the private series this is part of. Anyone can join an open
   * series, so being in one says nothing about who was invited.
   */
  seriesMember: boolean
}

export function canManage(relation: Relation) {
  return relation.signedIn && (relation.siteAdmin || relation.organizer)
}

export function canView(visibility: Visibility, relation: Relation) {
  return (
    visibility !== 'private' ||
    canManage(relation) ||
    (relation.signedIn &&
      (relation.registered || relation.invited || relation.seriesMember))
  )
}

/** Names are for people with an account. Everyone else sees numbers only. */
export function canSeePlayers(visibility: Visibility, relation: Relation) {
  return relation.signedIn && canView(visibility, relation)
}

export function isSignUpOpen(
  { signUpOpensAt }: { signUpOpensAt: Date | null },
  now = new Date(),
) {
  return signUpOpensAt === null || signUpOpensAt <= now
}

export function canRegister(
  tournament: {
    visibility: Visibility
    status: TournamentStatus
    lateRegOpen: boolean
    signUpOpensAt: Date | null
  },
  relation: Relation,
) {
  return (
    relation.signedIn &&
    !relation.registered &&
    canView(tournament.visibility, relation) &&
    (canManage(relation) || isSignUpOpen(tournament)) &&
    (tournament.status === 'scheduled' ||
      (tournament.status === 'running' && tournament.lateRegOpen))
  )
}
