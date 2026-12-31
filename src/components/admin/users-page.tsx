import { getRouteApi } from '@tanstack/react-router'
import { PageHeader, useViewer } from '#/components/layout/app-shell'
import { Avatar } from '#/components/ui/avatar'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { TextField } from '#/components/ui/field'
import { Empty } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import { authClient } from '#/lib/auth/client'
import { formText } from '#/lib/utils'

const route = getRouteApi('/_app/admin/users')

async function orThrow(
  call: Promise<{ error: { message?: string } | null }>,
): Promise<void> {
  const { error } = await call
  if (error) throw new Error(error.message ?? 'That did not work')
}

export function UsersPage() {
  const { users, total } = route.useLoaderData()
  const { search } = route.useSearch()
  const navigate = route.useNavigate()
  const viewer = useViewer()
  const { run, pending } = useAction()

  return (
    <>
      <PageHeader title="Accounts" intro={`${total} accounts`} />
      <form
        className="mb-5 flex max-w-md items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          const text = formText(new FormData(event.currentTarget), 'search')
          void navigate({ search: { search: text.trim() || undefined } })
        }}
      >
        <TextField
          name="search"
          label="Name or email"
          defaultValue={search}
          className="flex-1"
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>
      {users.length === 0 && <Empty>Nobody matches.</Empty>}
      <ul className="drawn divide-y divide-rule bg-card empty:hidden">
        {users.map((person) => {
          const isAdmin = person.role === 'admin'
          return (
            <li
              key={person.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3"
            >
              <Avatar name={person.name} image={person.image} />
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate font-medium">
                  {person.name}
                  {isAdmin && ' · Admin'}
                  {person.banned && (
                    <span className="text-danger"> · Blocked</span>
                  )}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {person.email}
                </p>
              </div>
              {person.id !== viewer?.id && (
                <div className="flex gap-1">
                  <ConfirmButton
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    title={
                      isAdmin
                        ? `Take admin rights from ${person.name}?`
                        : `Make ${person.name} an admin?`
                    }
                    description="Admins can see and change every tournament and every account."
                    confirm={isAdmin ? 'Take rights' : 'Make admin'}
                    onConfirm={() =>
                      run(() =>
                        orThrow(
                          authClient.admin.setRole({
                            userId: person.id,
                            role: isAdmin ? 'user' : 'admin',
                          }),
                        ),
                      )
                    }
                  >
                    {isAdmin ? 'Remove admin' : 'Make admin'}
                  </ConfirmButton>
                  {person.banned ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={pending}
                      onClick={() =>
                        void run(() =>
                          orThrow(
                            authClient.admin.unbanUser({ userId: person.id }),
                          ),
                        )
                      }
                    >
                      Unblock
                    </Button>
                  ) : (
                    <ConfirmButton
                      variant="ghost"
                      size="sm"
                      disabled={pending}
                      title={`Block ${person.name}?`}
                      description="They are signed out everywhere and cannot sign in until you unblock them."
                      confirm="Block"
                      onConfirm={() =>
                        run(() =>
                          orThrow(
                            authClient.admin.banUser({ userId: person.id }),
                          ),
                        )
                      }
                    >
                      Block
                    </ConfirmButton>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
