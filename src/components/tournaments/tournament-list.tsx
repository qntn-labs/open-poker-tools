import { Link } from '@tanstack/react-router'
import { LocalTime } from '#/components/ui/local-time'
import { formatMoney, plural } from '#/lib/format'
import type { TournamentSummary } from '#/lib/tournaments/manage.server'
import { cn } from '#/lib/utils'

const STATUS_LABELS = {
  running: 'Playing now',
  finished: 'Finished',
  canceled: 'Canceled',
}

export function StatusBadge({
  status,
}: {
  status: TournamentSummary['status']
}) {
  if (status === 'scheduled') return null
  return (
    <span
      className={cn(
        'text-sm font-medium',
        status === 'running'
          ? 'text-primary'
          : status === 'canceled'
            ? 'text-danger'
            : 'text-muted-foreground',
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  )
}

export function TournamentList({ rows }: { rows: TournamentSummary[] }) {
  return (
    <ul className="rows">
      {rows.map((row) => (
        <li key={row.id}>
          <Link
            to="/tournaments/$id"
            params={{ id: row.id }}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 -mx-3 rounded-[10px] px-3 py-3.5 hover:bg-muted"
          >
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2 font-semibold break-words">
                {row.name}
                <StatusBadge status={row.status} />
              </span>
              <span className="text-muted-foreground">
                <LocalTime date={row.startsAt} />
                {row.city || row.place ? ` · ${row.city ?? row.place}` : ''}
              </span>
            </span>
            <span className="text-right text-muted-foreground">
              <span className="font-semibold text-foreground">
                {row.buyInCents
                  ? formatMoney(row.buyInCents, row.currency)
                  : 'Free'}
              </span>
              {' · '}
              {row.maxPlayers
                ? `${row.players} of ${plural(row.maxPlayers, 'player')}`
                : plural(row.players, 'player')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
