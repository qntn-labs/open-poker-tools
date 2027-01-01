import { Coffee, Ellipsis, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { Dialog } from '#/components/ui/dialog'
import type { Level } from '#/lib/tournaments/levels'
import { levelNumber } from '#/lib/tournaments/levels'

function NumberCell({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      aria-label={label}
      // An empty box reads as 0, and shows as empty again.
      value={value || ''}
      placeholder="0"
      onChange={(event) =>
        onChange(Math.max(0, event.target.valueAsNumber || 0))
      }
      className="h-10 w-full min-w-0 rounded-lg border border-outline bg-card px-1 text-center tabular-nums focus-visible:border-primary"
    />
  )
}

const ROW =
  'grid grid-cols-[2rem_repeat(3,minmax(0,1fr))_3.25rem_2.25rem] items-center gap-1.5'

export function LevelEditor({
  levels,
  onChange,
}: {
  levels: Level[]
  onChange: (levels: Level[]) => void
}) {
  const replace = (index: number, level: Level) =>
    onChange(levels.map((old, i) => (i === index ? level : old)))
  const last = levels.findLast((level) => level.kind === 'blinds')
  const [editing, setEditing] = useState<number | null>(null)
  const nameOf = (index: number) => {
    const number = levelNumber(levels, index)
    return levels[index]?.kind === 'break'
      ? `break after level ${number}`
      : `level ${number}`
  }
  const change = (next: Level[]) => {
    setEditing(null)
    onChange(next)
  }
  const insert = (index: number, level: Level) =>
    change(levels.toSpliced(index, 0, level))

  return (
    <div className="grid gap-2">
      <div
        aria-hidden
        className={`${ROW} text-center text-sm font-medium text-muted-foreground`}
      >
        <span />
        <span>Small</span>
        <span>Big</span>
        <span>Ante</span>
        <span>Min</span>
        <span />
      </div>
      <ol className="grid gap-1.5">
        {levels.map((level, index) => {
          const number = levelNumber(levels, index)
          const name = nameOf(index)
          return (
            // Rows have no identity of their own, only their place in the list.
            // oxlint-disable-next-line react/no-array-index-key
            <li key={index} className={ROW}>
              <span className="text-center font-semibold text-muted-foreground tabular-nums">
                {level.kind === 'break' ? '' : number}
              </span>
              {level.kind === 'break' ? (
                <span className="col-span-3 flex h-10 items-center justify-center gap-2 rounded-lg bg-primary-soft font-semibold text-primary">
                  <Coffee className="size-4" /> Break
                </span>
              ) : (
                <>
                  <NumberCell
                    label={`Small blind, ${name}`}
                    value={level.smallBlind}
                    onChange={(smallBlind) =>
                      replace(index, { ...level, smallBlind })
                    }
                  />
                  <NumberCell
                    label={`Big blind, ${name}`}
                    value={level.bigBlind}
                    onChange={(bigBlind) =>
                      replace(index, { ...level, bigBlind })
                    }
                  />
                  <NumberCell
                    label={`Ante, ${name}`}
                    value={level.ante}
                    onChange={(ante) => replace(index, { ...level, ante })}
                  />
                </>
              )}
              <NumberCell
                label={`Minutes, ${name}`}
                value={level.minutes}
                onChange={(minutes) => replace(index, { ...level, minutes })}
              />
              <button
                type="button"
                aria-label={`Add after or remove ${name}`}
                className="grid h-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => setEditing(index)}
              >
                <Ellipsis className="size-4" />
              </button>
            </li>
          )
        })}
      </ol>
      <div className="mt-1 flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            onChange([
              ...levels,
              {
                kind: 'blinds',
                smallBlind: last ? last.smallBlind * 2 : 25,
                bigBlind: last ? last.bigBlind * 2 : 50,
                ante: last?.ante ? last.ante * 2 : 0,
                minutes: last?.minutes ?? 20,
              },
            ])
          }
        >
          <Plus /> Level
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={levels.length === 0}
          onClick={() => onChange([...levels, { kind: 'break', minutes: 10 }])}
        >
          <Plus /> Break
        </Button>
      </div>

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={`After ${editing === null ? '' : nameOf(editing)}`}
        description="A new level starts as a copy of the one before it."
      >
        {editing !== null && (
          <div className="grid gap-2">
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                const copy = levels
                  .slice(0, editing + 1)
                  .findLast((level) => level.kind === 'blinds')
                if (copy) insert(editing + 1, { ...copy })
              }}
            >
              <Plus /> Add a level here
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() =>
                insert(editing + 1, { kind: 'break', minutes: 10 })
              }
            >
              <Coffee /> Add a break here
            </Button>
            <Button
              variant="danger"
              size="lg"
              onClick={() => change(levels.toSpliced(editing, 1))}
            >
              <Trash2 /> Remove {nameOf(editing)}
            </Button>
          </div>
        )}
      </Dialog>
    </div>
  )
}
