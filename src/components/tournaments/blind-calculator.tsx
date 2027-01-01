import { Calculator } from 'lucide-react'
import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { Dialog } from '#/components/ui/dialog'
import { TextField } from '#/components/ui/field'
import { formatChips } from '#/lib/format'
import { suggestLevels } from '#/lib/tournaments/calculator'
import type { Level } from '#/lib/tournaments/levels'

const within = (text: string, min: number, max: number) => {
  const value = Number(text.replace(',', '.'))
  return text.trim() !== '' && value >= min && value <= max ? value : null
}

/** Works out the blinds from the people, the chips and the time there is. */
export function BlindCalculator({
  startingStack = '10000',
  stackFixed = false,
  onUse,
}: {
  startingStack?: string
  stackFixed?: boolean
  onUse: (levels: Level[], startingStack: number) => void
}) {
  const [open, setOpen] = useState(false)
  const [players, setPlayers] = useState('10')
  const [hours, setHours] = useState('4')
  const [stack, setStack] = useState(startingStack)
  const input = {
    players: within(players, 2, 1000),
    startingStack: within(stack, 500, 1_000_000),
    hours: within(hours, 0.5, 16),
  }
  const ready =
    input.players && input.startingStack && input.hours
      ? {
          players: Math.round(input.players),
          startingStack: Math.round(input.startingStack),
          hours: input.hours,
        }
      : null
  const result = ready && suggestLevels(ready)
  const start = result?.levels[0]

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="w-fit"
        onClick={() => {
          setStack(startingStack)
          setOpen(true)
        }}
      >
        <Calculator /> Fit the blinds to your evening
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Fit the blinds to your evening"
      >
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <TextField
              label="Players"
              inputMode="numeric"
              value={players}
              error={input.players ? undefined : 'From 2 to 1,000'}
              onChange={(event) => setPlayers(event.target.value)}
            />
            <TextField
              label="Hours to play"
              inputMode="decimal"
              value={hours}
              error={input.hours ? undefined : 'From half an hour to 16'}
              onChange={(event) => setHours(event.target.value)}
            />
          </div>
          <TextField
            label="Starting stack"
            inputMode="numeric"
            value={stack}
            disabled={stackFixed}
            hint="Expecting rebuys? Count each one as a player."
            error={input.startingStack ? undefined : 'From 500 to 1,000,000'}
            onChange={(event) => setStack(event.target.value)}
          />
          {result && start?.kind === 'blinds' && (
            <p aria-live="polite">
              <strong className="font-semibold">
                {result.minutes} minute levels, starting at{' '}
                {formatChips(start.smallBlind)} / {formatChips(start.bigBlind)}.
              </strong>{' '}
              The game should end around level {result.lastLevel}.
            </p>
          )}
          <Button
            size="lg"
            disabled={!result}
            onClick={() => {
              if (!result || !ready) return
              onUse(result.levels, ready.startingStack)
              setOpen(false)
            }}
          >
            Use these blinds
          </Button>
        </div>
      </Dialog>
    </>
  )
}
