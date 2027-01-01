/** What people can turn off. Anything else concerns only them, right now. */
export const ALERTS = [
  'newGames',
  'reminders',
  'signUps',
  'changeEmails',
] as const
export type Alert = (typeof ALERTS)[number]

/** A moment in the time zone of the game, for messages that leave the app. */
export function formatWhen(
  date: Date,
  timeZone: string | null,
  format: 'full' | 'time' = 'full',
) {
  return new Intl.DateTimeFormat('en-GB', {
    ...(format === 'full' && {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
    hour: '2-digit',
    minute: '2-digit',
    timeZone: timeZone ?? 'UTC',
    ...(!timeZone && { timeZoneName: 'short' }),
  }).format(date)
}

export function isTimeZone(name: string) {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: name }))
  } catch {
    return false
  }
}
