import { useState } from 'react'
import { useViewer } from '#/components/layout/app-shell'
import { UsernameForm } from '#/components/tournaments/tournament-page'
import { Avatar } from '#/components/ui/avatar'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { Dialog } from '#/components/ui/dialog'
import { SelectField } from '#/components/ui/field'
import { Section } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import {
  addClubGuest,
  addClubMember,
  answerRequest,
  linkClubGuest,
  removeClubGuest,
  removeClubMember,
  setClubRole,
} from '#/lib/clubs/clubs.functions'
import type { ClubPage } from '#/lib/clubs/clubs.server'
import { CLUB_ROLES } from '#/lib/clubs/roles'
import type { ClubRole } from '#/lib/clubs/roles'
import { plural } from '#/lib/format'

export const ROLE_LABELS: Record<ClubRole, string> = {
  organizer: 'Organizer',
  floor: 'Floor',
  member: 'Member',
}
const ROLE_HINTS: Record<ClubRole, string> = {
  organizer: 'Runs the club: members, seasons, and every game in it.',
  floor: 'Runs the games: clock, buy-ins, seats and knockouts.',
  member: 'Sees the games and the ranking, and joins them.',
}

/** People at the door. Nothing else on the page matters more to an organizer. */
export function Requests({ page: { club, requests } }: { page: ClubPage }) {
  const { run, pending } = useAction()
  if (requests.length === 0) return null
  const answer = (userId: string, choice: 'accept' | 'remove' | 'block') =>
    run(() => answerRequest({ data: { id: club.id, userId, answer: choice } }))
  return (
    <Section title="Want to join" aside={requests.length}>
      <ul className="rows">
        {requests.map((person) => (
          <li key={person.userId} className="flex items-center gap-3 py-2.5">
            <Avatar name={person.name} image={person.image} />
            <span className="min-w-0 flex-1 truncate font-medium">
              {person.name}
            </span>
            <Button
              size="sm"
              disabled={pending}
              aria-label={`Let ${person.name} in`}
              onClick={() => void answer(person.userId, 'accept')}
            >
              Let in
            </Button>
            <ConfirmButton
              variant="ghost"
              size="sm"
              disabled={pending}
              aria-label={`Refuse ${person.name}`}
              title={`Refuse ${person.name}?`}
              description="They cannot ask again, unless you add them yourself."
              confirm="Refuse"
              onConfirm={() => answer(person.userId, 'block')}
            >
              Refuse
            </ConfirmButton>
          </li>
        ))}
      </ul>
    </Section>
  )
}

type Member = NonNullable<ClubPage['members']>[number]

export function Members({ page }: { page: ClubPage }) {
  const { club, can, members, memberCount } = page
  const viewer = useViewer()
  const { run, pending } = useAction()
  const [chosen, setChosen] = useState<Member | null>(null)
  if (!members) return null
  return (
    <Section title="Members" aside={memberCount}>
      <div className="grid gap-3">
        <ul className="rows">
          {members.map((member) => (
            <li key={member.userId} className="flex items-center gap-3 py-2.5">
              <Avatar name={member.name} image={member.image} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {member.name}
                </span>
                {member.role !== 'member' && (
                  <span className="text-sm text-muted-foreground">
                    {ROLE_LABELS[member.role]}
                  </span>
                )}
              </span>
              {can.manage && member.userId !== viewer?.id && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Change ${member.name}`}
                  onClick={() => setChosen(member)}
                >
                  Change
                </Button>
              )}
            </li>
          ))}
        </ul>
        {can.manage && (
          <UsernameForm
            label="Add a member by username"
            action="Add"
            disabled={pending}
            onSubmit={(username) =>
              run(
                () => addClubMember({ data: { id: club.id, username } }),
                `${username} is in ${club.name}`,
              )
            }
          />
        )}
        <Blocked page={page} />
      </div>
      {chosen && (
        <MemberDialog
          clubId={club.id}
          member={chosen}
          onClose={() => setChosen(null)}
        />
      )}
    </Section>
  )
}

function MemberDialog({
  clubId,
  member,
  onClose,
}: {
  clubId: string
  member: Member
  onClose: () => void
}) {
  const { run, pending } = useAction()
  const [role, setRole] = useState(member.role)
  const target = { id: clubId, userId: member.userId }
  const remove = async (block: boolean) => {
    const done = block ? `${member.name} is blocked` : `${member.name} is out`
    if (await run(() => removeClubMember({ data: { ...target, block } }), done))
      onClose()
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={member.name}
    >
      <div className="grid gap-4">
        <SelectField
          label="Role"
          value={role}
          hint={ROLE_HINTS[role]}
          onChange={(event) => setRole(event.target.value as ClubRole)}
        >
          {CLUB_ROLES.map((value) => (
            <option key={value} value={value}>
              {ROLE_LABELS[value]}
            </option>
          ))}
        </SelectField>
        <Button
          disabled={pending || role === member.role}
          onClick={async () => {
            if (await run(() => setClubRole({ data: { ...target, role } })))
              onClose()
          }}
        >
          Save role
        </Button>
        <div className="grid grid-cols-2 gap-2 border-t border-rule pt-4">
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => void remove(false)}
          >
            Remove
          </Button>
          <Button
            variant="outline"
            className="text-danger"
            disabled={pending}
            onClick={() => void remove(true)}
          >
            Remove and block
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Their results stay. Someone who is blocked cannot ask to join again.
        </p>
      </div>
    </Dialog>
  )
}

function Blocked({ page: { club, blocked } }: { page: ClubPage }) {
  const { run, pending } = useAction()
  if (blocked.length === 0) return null
  return (
    <details className="text-muted-foreground">
      <summary className="w-fit rounded-md">
        {plural(blocked.length, 'blocked person', 'blocked people')}
      </summary>
      <ul className="rows mt-2">
        {blocked.map((person) => (
          <li key={person.userId} className="flex items-center gap-3 py-1.5">
            <span className="min-w-0 flex-1 truncate">{person.name}</span>
            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              aria-label={`Unblock ${person.name}`}
              onClick={() =>
                void run(() =>
                  answerRequest({
                    data: {
                      id: club.id,
                      userId: person.userId,
                      answer: 'remove',
                    },
                  }),
                )
              }
            >
              Unblock
            </Button>
          </li>
        ))}
      </ul>
    </details>
  )
}

type Guest = ClubPage['guests'][number]

/** Friends without an account, offered when adding players to a game. */
export function Guests({ page: { club, can, guests } }: { page: ClubPage }) {
  const { run, pending } = useAction()
  const [chosen, setChosen] = useState<Guest | null>(null)
  if (!can.manage) return null
  return (
    <Section title="Regular guests" aside={guests.length || undefined}>
      <div className="grid gap-3">
        {guests.length === 0 && (
          <p className="text-muted-foreground">
            Friends without an account. Add them once, and pick them in every
            game.
          </p>
        )}
        {guests.length > 0 && (
          <ul className="rows">
            {guests.map((guest) => (
              <li key={guest.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1 truncate font-medium">
                  {guest.name}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Change ${guest.name}`}
                  onClick={() => setChosen(guest)}
                >
                  Change
                </Button>
              </li>
            ))}
          </ul>
        )}
        <UsernameForm
          label="Name of a guest"
          action="Add"
          disabled={pending}
          onSubmit={(name) =>
            run(() => addClubGuest({ data: { id: club.id, name } }))
          }
        />
      </div>
      {chosen && (
        <Dialog
          open
          onOpenChange={(open) => !open && setChosen(null)}
          title={chosen.name}
          description="Do they have an account now? Their results in this club move to it, and they become a member."
        >
          <div className="grid gap-4">
            <UsernameForm
              label="Their username"
              action="Link"
              disabled={pending}
              onSubmit={async (username) => {
                const linked = await run(
                  () => linkClubGuest({ data: { id: chosen.id, username } }),
                  `${chosen.name} is now ${username}`,
                )
                if (linked) setChosen(null)
              }}
            />
            <Button
              variant="outline"
              disabled={pending}
              onClick={async () => {
                const removed = await run(() =>
                  removeClubGuest({ data: { id: chosen.id } }),
                )
                if (removed) setChosen(null)
              }}
            >
              Remove from the list
            </Button>
          </div>
        </Dialog>
      )}
    </Section>
  )
}
