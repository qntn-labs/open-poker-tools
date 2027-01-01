import { getRouteApi, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { sileo } from 'sileo'
import { ThemeToggle } from '#/components/app/theme-toggle'
import { AlertSettings } from './alert-settings'
import { AvatarForm } from './avatar-form'
import { PushSettings } from './push-settings'
import { Button } from '#/components/ui/button'
import { TextField } from '#/components/ui/field'
import { Section } from '#/components/ui/section'
import { turnOffPush } from '#/hooks/use-push'
import { authClient } from '#/lib/auth/client'
import { passwordSchema, usernameSchema } from '#/lib/auth/schemas'
import { formText } from '#/lib/utils'

const route = getRouteApi('/_app/account/')

type Result = { error: { message?: string } | null }

/** One small form per setting, each saved on its own. */
function SettingForm({
  children,
  action,
  onSave,
}: {
  children: ReactNode
  action: string
  /** Returns what to tell the person, or throws the reason it failed. */
  onSave: (data: FormData) => Promise<string>
}) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setPending(true)
    setError('')
    try {
      sileo.success({ title: await onSave(new FormData(form)) })
      for (const input of form.querySelectorAll<HTMLInputElement>(
        'input[type=password]',
      ))
        input.value = ''
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'That did not work')
    } finally {
      setPending(false)
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-3">
      {children}
      <p role="alert" className="font-medium text-danger empty:hidden">
        {error}
      </p>
      <Button
        type="submit"
        variant="outline"
        className="w-fit"
        disabled={pending}
      >
        {action}
      </Button>
    </form>
  )
}

async function check(result: Promise<Result>) {
  const { error } = await result
  if (error) throw new Error(error.message ?? 'That did not work')
}

export function ProfilePage() {
  const viewer = route.useRouteContext()
  const { email, pushKey, muted } = route.useLoaderData()
  const router = useRouter()

  return (
    <div className="grid max-w-xl gap-10">
      <Section title="Picture">
        <AvatarForm />
      </Section>

      <Section title="Name">
        <SettingForm
          action="Save name"
          onSave={async (data) => {
            const parsed = usernameSchema.safeParse(data.get('username'))
            if (!parsed.success)
              throw new Error(parsed.error.issues[0]?.message)
            const username = parsed.data
            await check(authClient.updateUser({ username }))
            await router.invalidate()
            return `You are now ${username}`
          }}
        >
          <TextField
            name="username"
            label="Username"
            hint="The name other players see."
            defaultValue={viewer.username}
          />
        </SettingForm>
      </Section>

      <Section title="Email">
        <SettingForm
          action="Change email"
          onSave={async (data) => {
            await check(
              // Not authClient.changeEmail: our server also asks the password.
              authClient.$fetch('/change-email', {
                method: 'POST',
                body: {
                  newEmail: formText(data, 'email'),
                  password: formText(data, 'password'),
                  callbackURL: '/account',
                },
              }),
            )
            return 'Check your email to confirm the change'
          }}
        >
          <TextField
            name="email"
            type="email"
            label="Email address"
            required
            defaultValue={email}
          />
          <TextField
            name="password"
            type="password"
            label="Current password"
            autoComplete="current-password"
            required
          />
        </SettingForm>
      </Section>

      <Section title="Password">
        <SettingForm
          action="Change password"
          onSave={async (data) => {
            const parsed = passwordSchema.safeParse(data.get('newPassword'))
            if (!parsed.success)
              throw new Error(parsed.error.issues[0]?.message)
            await check(
              authClient.changePassword({
                currentPassword: formText(data, 'currentPassword'),
                newPassword: parsed.data,
                revokeOtherSessions: true,
              }),
            )
            return 'Password changed. Other devices are signed out'
          }}
        >
          <TextField
            name="currentPassword"
            type="password"
            label="Current password"
            autoComplete="current-password"
            required
          />
          <TextField
            name="newPassword"
            type="password"
            label="New password"
            autoComplete="new-password"
            required
          />
        </SettingForm>
      </Section>

      <Section title="Notifications">
        {pushKey && <PushSettings publicKey={pushKey} />}
        <div className={pushKey ? 'mt-4' : undefined}>
          <AlertSettings muted={muted} push={pushKey !== null} />
        </div>
      </Section>

      <Section title="Theme">
        <ThemeToggle />
      </Section>

      <Button
        variant="outline"
        className="w-fit"
        onClick={async () => {
          // Signing out matters more than a push service that is down.
          await turnOffPush().catch(() => undefined)
          await authClient.signOut()
          await router.navigate({ to: '/' })
          await router.invalidate()
        }}
      >
        Sign out
      </Button>

      <details className="border-t border-rule pt-6">
        <summary className="w-fit rounded-md text-muted-foreground">
          Delete your account
        </summary>
        <div className="mt-4 grid gap-4">
          <p className="text-muted-foreground">
            This cannot be undone. Your places, structures and picture are
            deleted.
          </p>
          <SettingForm
            action="Delete my account"
            onSave={async (data) => {
              await check(
                authClient.deleteUser({ password: formText(data, 'password') }),
              )
              await router.navigate({ to: '/' })
              await router.invalidate()
              return 'Your account is deleted'
            }}
          >
            <TextField
              name="password"
              type="password"
              label="Your password"
              autoComplete="current-password"
              required
            />
          </SettingForm>
        </div>
      </details>
    </div>
  )
}
