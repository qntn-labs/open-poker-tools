import { useHydrated } from '#/hooks/use-hydrated'
import { cn } from '#/lib/utils'

const FORMATS = {
  full: {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  },
  short: {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  },
  time: { hour: '2-digit', minute: '2-digit' },
  date: { day: 'numeric', month: 'short', year: 'numeric' },
} satisfies Record<string, Intl.DateTimeFormatOptions>

/**
 * A moment in the reader's own time zone. The server does not know it, so the
 * text stays invisible, holding its space, until the browser fills it in.
 */
export function LocalTime({
  date,
  format = 'short',
}: {
  date: Date
  format?: keyof typeof FORMATS
}) {
  const hydrated = useHydrated()
  return (
    <time
      dateTime={date.toISOString()}
      className={cn(!hydrated && 'opacity-0')}
    >
      {new Intl.DateTimeFormat('en-GB', {
        ...FORMATS[format],
        ...(hydrated ? {} : { timeZone: 'UTC' }),
      }).format(date)}
    </time>
  )
}
