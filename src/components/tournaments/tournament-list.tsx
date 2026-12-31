import { Link } from '@tanstack/react-router'
import { LocalTime } from '#/components/ui/local-time'
import { formatMoney, plural } from '#/lib/format'
import type { TournamentSummary } from '#/lib/tournaments/manage.server'
import { cn } from '#/lib/utils'

export function StatusBadge({
  status,
}: {
  status: TournamentSummary['status']
}) {
  if (status === 'scheduled') return null
  return (
    <span
      className={cn(
        'rounded-md px-2 py-0.5 text-sm font-bold',
        status === 'running'
          ? 'bg-live text-live-foreground'
          : 'bg-muted text-muted-foreground',
      )}
    >
      {status === 'running' ? 'Playing now' : 'Finished'}
    </span>
  )
}

export function TournamentList({ rows }: { rows: TournamentSummary[] }) {
  return (
    <ul className="drawn divide-y divide-rule overflow-hidden bg-card">
      {rows.map((row) => (
        <li key={row.id}>
          <Link
            to="/tournaments/$id"
            params={{ id: row.id }}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3.5 -outline-offset-4 hover:bg-muted"
          >
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2 text-lg font-semibold break-words">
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
