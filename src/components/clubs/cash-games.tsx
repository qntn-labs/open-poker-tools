import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { CashForm } from '#/components/cash/cash-form'
import { Button } from '#/components/ui/button'
import { LocalTime } from '#/components/ui/local-time'
import { Section } from '#/components/ui/section'
import type { ClubPage } from '#/lib/clubs/clubs.server'

const FIRST = 5

export function CashGames({ page: { club, can, cash } }: { page: ClubPage }) {
  const [creating, setCreating] = useState(false)
  const [all, setAll] = useState(false)
  if (!can.run && cash.length === 0) return null
  return (
    <Section title="Cash games" aside={cash.length || undefined}>
      <div className="grid justify-items-start gap-3">
        {cash.length === 0 && (
          <p className="text-muted-foreground">
            Keep track of buy-ins and cash-outs, and see who pays whom.
          </p>
        )}
        {cash.length > 0 && (
          <ul className="rows w-full">
            {cash.slice(0, all ? undefined : FIRST).map((game) => (
              <li key={game.id}>
                <Link
                  to="/cash/$id"
                  params={{ id: game.id }}
                  className="-mx-3 flex items-center justify-between gap-4 rounded-[10px] px-3 py-3 hover:bg-muted"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {game.name}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      <LocalTime date={game.startsAt} format="date" />
                      {game.stakes && ` · ${game.stakes}`}
                    </span>
                  </span>
                  {!game.endedAt && (
                    <span className="shrink-0 text-sm font-medium text-primary">
                      Open
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!all && cash.length > FIRST && (
          <Button variant="ghost" size="sm" onClick={() => setAll(true)}>
            Show all
          </Button>
        )}
        {can.run && (
          <Button variant="outline" onClick={() => setCreating(true)}>
            <Plus /> New cash game
          </Button>
        )}
      </div>
      {creating && (
        <CashForm
          target={{ clubId: club.id }}
          initial={cash[0]}
          onClose={() => setCreating(false)}
        />
      )}
    </Section>
  )
}
