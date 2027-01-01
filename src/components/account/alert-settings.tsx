import { useState } from 'react'
import { useAction } from '#/hooks/use-action'
import type { Alert } from '#/lib/notifications/alerts'
import { setAlert } from '#/lib/notifications/notifications.functions'

const CHOICES: Array<{ alert: Alert; label: string; hint: string }> = [
  {
    alert: 'newGames',
    label: 'New games',
    hint: 'A game is added to one of your clubs, or its sign-up opens.',
  },
  {
    alert: 'reminders',
    label: 'Reminders',
    hint: 'The day before a game you joined, and an hour before.',
  },
  {
    alert: 'signUps',
    label: 'Sign-ups',
    hint: 'Someone joins or leaves a game you organize, or wants to join your club.',
  },
]
const EMAIL: typeof CHOICES = [
  {
    alert: 'changeEmails',
    label: 'Emails about changes',
    hint: 'A game you joined is moved or canceled. Needs a confirmed email address.',
  },
]

/** For the whole account, unlike the switch for this device. */
export function AlertSettings({
  muted,
  push,
}: {
  muted: Alert[]
  push: boolean
}) {
  const { run, pending } = useAction()
  // Shown at once, while the server saves it.
  const [saving, setSaving] = useState<{ alert: Alert; on: boolean }>()
  return (
    <ul className="rows">
      {[...(push ? CHOICES : []), ...EMAIL].map(({ alert, label, hint }) => (
        <li key={alert}>
          <label className="flex cursor-pointer items-center gap-4 py-3">
            <span className="flex-1">
              <span className="block font-medium">{label}</span>
              <span className="block text-sm text-muted-foreground">
                {hint}
              </span>
            </span>
            <input
              type="checkbox"
              aria-label={label}
              className="size-6 accent-primary"
              checked={
                saving?.alert === alert ? saving.on : !muted.includes(alert)
              }
              disabled={pending}
              onChange={(event) => {
                const on = event.target.checked
                setSaving({ alert, on })
                void run(() => setAlert({ data: { alert, on } })).finally(() =>
                  setSaving(undefined),
                )
              }}
            />
          </label>
        </li>
      ))}
    </ul>
  )
}
