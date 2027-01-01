import { Link, getRouteApi } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { CardTools, PageHeader } from '#/components/layout/app-shell'
import { PlayingCard } from '#/components/poker/playing-card'
import { Button } from '#/components/ui/button'
import { LocalTime } from '#/components/ui/local-time'
import { Empty } from '#/components/ui/section'
import { heroResult } from '#/lib/hands/engine'
import { LATEST_HANDS } from '#/lib/hands/schemas'
import { ResultAmount } from './result-amount'

const route = getRouteApi('/_app/hands/')

export function HandsPage() {
  const hands = route.useLoaderData()
  return (
    <>
      <CardTools />
      <PageHeader
        title="Your hands"
        intro="Write down a hand while you still remember it, and watch it again later."
      >
        <Button asChild>
          <Link to="/hands/new">
            <Plus /> Record a hand
          </Link>
        </Button>
      </PageHeader>
      {hands.length === 0 ? (
        <Empty>
          Nothing here yet. Record a hand to replay it or send it to a friend.
        </Empty>
      ) : (
        <ul className="rows">
          {hands.map(({ id, title, hand, shared, createdAt }) => (
            <li key={id}>
              <Link
                to="/hands/$id"
                params={{ id }}
                className="-mx-3 flex min-h-16 items-center gap-3 rounded-[10px] px-3 py-2.5 hover:bg-muted"
              >
                <span className="flex w-17 shrink-0 gap-1">
                  {hand.players[hand.hero]?.cards?.map((card) => (
                    <PlayingCard key={card} card={card} className="w-8" />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{title}</span>
                  <span className="block text-sm text-muted-foreground">
                    <LocalTime date={createdAt} format="date" />
                    {shared && ' · Shared'}
                  </span>
                </span>
                <ResultAmount chips={heroResult(hand) ?? 0} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {hands.length === LATEST_HANDS && (
        <p className="mt-3 text-muted-foreground">
          These are your latest {LATEST_HANDS} hands.
        </p>
      )}
    </>
  )
}
