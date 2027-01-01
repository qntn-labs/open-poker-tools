/**
 * Nothing is ever listed for strangers: an unlisted game is for anyone who has
 * its link, one for members only for the people in its club, and a private one
 * only for the people invited to it.
 */
export const VISIBILITIES = ['unlisted', 'members', 'private'] as const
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
  /** Organizes this tournament, or the club it belongs to. */
  organizer: boolean
  /** Helps to run the games of its club, without changing their settings. */
  floor: boolean
  registered: boolean
  invited: boolean
  clubMember: boolean
  /** Someone let them into the club, so they may know where people live. */
  vetted: boolean
}

export function canManage(relation: Relation) {
  return relation.signedIn && (relation.siteAdmin || relation.organizer)
}

/** The clock, buy-ins, seats and knockouts. */
export function canRun(relation: Relation) {
  return canManage(relation) || (relation.signedIn && relation.floor)
}

export function canView(visibility: Visibility, relation: Relation) {
  return (
    visibility === 'unlisted' ||
    canRun(relation) ||
    (relation.signedIn &&
      (relation.registered ||
        relation.invited ||
        (visibility === 'members' && relation.clubMember)))
  )
}

/** Names are for people with an account. Everyone else sees numbers only. */
export function canSeePlayers(visibility: Visibility, relation: Relation) {
  return relation.signedIn && canView(visibility, relation)
}

/** Saying "I can't make it", so that nobody has to ask. */
export function canDecline(status: TournamentStatus, relation: Relation) {
  return (
    relation.signedIn &&
    status === 'scheduled' &&
    (relation.clubMember || relation.invited)
  )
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
