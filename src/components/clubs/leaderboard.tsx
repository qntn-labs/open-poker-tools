import type { ReactNode } from 'react'
import { Avatar } from '#/components/ui/avatar'
import { Section } from '#/components/ui/section'
import { formatMoney, plural } from '#/lib/format'
import type { ClubPage } from '#/lib/clubs/clubs.server'

export function Leaderboard({
  board: { rows, games, currency, rules },
  children,
}: {
  board: NonNullable<ClubPage['leaderboard']>
  /** Chooses what the ranking is about. */
  children?: ReactNode
}) {
  return (
    <Section title="Leaderboard" aside={plural(games, 'game')}>
      {children}
      <ol className="rows">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center gap-3 py-2.5">
            <span className="font-title w-6 shrink-0 text-lg tabular-nums">
              {row.rank}
            </span>
            <Avatar name={row.name} image={row.image} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{row.name}</span>
              <span className="block text-sm text-muted-foreground">
                {[
                  plural(row.games, 'game'),
                  row.wins > 0 && plural(row.wins, 'win'),
                  row.knockouts > 0 && plural(row.knockouts, 'knockout'),
                  currency &&
                    row.wonCents > 0 &&
                    `won ${formatMoney(row.wonCents, currency)}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            <span className="text-right leading-tight font-bold tabular-nums">
              {row.points}
              <span className="block text-sm font-normal text-muted-foreground">
                points
              </span>
            </span>
          </li>
        ))}
      </ol>
      <details className="mt-3 text-muted-foreground">
        <summary className="w-fit rounded-md">How points work</summary>
        <div className="mt-2 grid gap-1">
          {rules.map((rule) => (
            <p key={rule}>{rule}</p>
          ))}
          <p>
            Private games do not count. Guests are matched by name, so use the
            same name every time.
          </p>
        </div>
      </details>
    </Section>
  )
}
