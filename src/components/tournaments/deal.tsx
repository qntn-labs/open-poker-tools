import { Handshake } from 'lucide-react'
import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { Dialog } from '#/components/ui/dialog'
import { inputClass } from '#/components/ui/field'
import { useAction } from '#/hooks/use-action'
import { formatChips, formatMoney } from '#/lib/format'
import { splitPrizes } from '#/lib/tournaments/payouts'
import { makeDeal } from '#/lib/tournaments/tournaments.functions'
import type { FieldPlayer, TournamentPage } from '#/lib/tournaments/view.server'
import { cn } from '#/lib/utils'

/** Lets the last players split the prizes that are left, and ends the game. */
export function DealButton({
  page,
  playing,
}: {
  page: TournamentPage
  playing: FieldPlayer[]
}) {
  const { tournament, counts } = page
  const { run, pending } = useAction()
  const [open, setOpen] = useState(false)
  const [byChips, setByChips] = useState(true)
  const [typed, setTyped] = useState<Record<string, string>>({})

  const money = (cents: number) => formatMoney(cents, tournament.currency)
  const prizes = page.payouts.slice(0, playing.length)
  const total = prizes.reduce((sum, prize) => sum + prize, 0)
  const lowest = prizes[playing.length - 1]
  const stacks = playing.map(({ id }) => Number(typed[id] ?? 0))
  const counted = stacks.reduce((sum, chips) => sum + chips, 0)
  const inPlay = counts.entries * tournament.startingStack
  const ready = !byChips || stacks.every((chips) => chips > 0)
  const split = ready
    ? splitPrizes(prizes, byChips ? stacks : stacks.map(() => 1))
    : null

  async function save() {
    const done = await run(
      () =>
        makeDeal({
          data: {
            id: tournament.id,
            totalCents: total,
            stacks: playing.map(({ id }, index) => ({
              playerId: id,
              chips: byChips ? (stacks[index] ?? 0) : null,
            })),
          },
        }),
      'Results are saved',
    )
    if (done) setOpen(false)
  }

  return (
    <>
      <Button
        variant="outline"
        className="mt-3 w-full"
        disabled={pending}
        onClick={() => setOpen(true)}
      >
        <Handshake /> Make a deal
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Split ${money(total)}`}
        description="The prizes that are left go to the players still in, and the game ends."
      >
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              aria-pressed={byChips}
              onClick={() => setByChips(true)}
            >
              By chips
            </Button>
            <Button
              variant="outline"
              aria-pressed={!byChips}
              onClick={() => setByChips(false)}
            >
              Evenly
            </Button>
          </div>
          <ul className="rows">
            {playing.map((player, index) => (
              <li
                key={player.id}
                className="flex min-h-15 items-center gap-3 py-2"
              >
                <span className="min-w-0 flex-1 truncate font-medium">
                  {player.name}
                </span>
                {byChips && (
                  <input
                    aria-label={`Chips of ${player.name}`}
                    placeholder="Chips"
                    inputMode="numeric"
                    autoComplete="off"
                    value={
                      typed[player.id] ? formatChips(stacks[index] ?? 0) : ''
                    }
                    onChange={(event) =>
                      setTyped({
                        ...typed,
                        [player.id]: event.target.value
                          .replace(/\D/g, '')
                          .slice(0, 9),
                      })
                    }
                    className={cn(inputClass, 'w-28 text-right')}
                  />
                )}
                <span className="w-20 text-right font-semibold">
                  {split ? money(split[index] ?? 0) : '–'}
                </span>
              </li>
            ))}
          </ul>
          <div className="grid gap-1 text-sm text-muted-foreground">
            {byChips && (
              <p
                className={cn(
                  ready && counted !== inPlay && 'font-medium text-danger',
                )}
              >
                {formatChips(counted)} of {formatChips(inPlay)} chips counted
              </p>
            )}
            <p>
              {!byChips
                ? 'Everyone shares first place.'
                : lowest
                  ? `Everyone gets at least ${money(lowest)}, and the rest goes by chips. Most chips is first place.`
                  : 'Most chips is first place.'}
              {tournament.bountyCents > 0 &&
                ' Everyone also keeps their own bounty.'}
            </p>
          </div>
          <Button
            size="lg"
            disabled={pending || !split}
            onClick={() => void save()}
          >
            Save the deal and finish
          </Button>
        </div>
      </Dialog>
    </>
  )
}
