import { useState } from 'react'
import { CardPicker } from '#/components/poker/card-picker'
import { PlayingCard } from '#/components/poker/playing-card'
import { Button } from '#/components/ui/button'
import { SelectField, TextField } from '#/components/ui/field'
import { positions } from '#/lib/hands/engine'
import { startHand } from '#/lib/hands/setup'
import type { Setup } from '#/lib/hands/setup'
import type { Hand } from '#/lib/hands/engine'
import { cardName } from '#/lib/poker/cards'
import type { Card } from '#/lib/poker/cards'

export function HandSetup({
  setup,
  heroName,
  onChange,
  onStart,
}: {
  setup: Setup
  heroName: string
  onChange: (setup: Setup) => void
  onStart: (hand: Hand) => void
}) {
  const [error, setError] = useState<string>()
  const [picking, setPicking] = useState(false)
  const seats = positions(setup.players)
  const set = (changes: Partial<Setup>) => onChange({ ...setup, ...changes })
  const setAt = (key: 'names' | 'stacks', at: number, value: string) =>
    set({
      [key]: Array.from({ length: 9 }, (_, index) =>
        index === at ? value : (setup[key][index] ?? ''),
      ),
    })
  const chipField = (
    label: string,
    key: 'smallBlind' | 'bigBlind' | 'ante' | 'stack',
  ) => (
    <TextField
      label={label}
      inputMode="numeric"
      value={setup[key]}
      onChange={(event) => set({ [key]: event.target.value })}
    />
  )

  return (
    <form
      className="grid max-w-2xl grid-cols-1 gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        const result = startHand(setup, heroName)
        if ('hand' in result) onStart(result.hand)
        else setError(result.error)
      }}
    >
      <div className="grid grid-cols-2 gap-4">
        <SelectField
          label="Players"
          value={setup.players}
          onChange={(event) => {
            const players = Number(event.target.value)
            set({ players, hero: Math.min(setup.hero, players - 1) })
          }}
        >
          {[2, 3, 4, 5, 6, 7, 8, 9].map((count) => (
            <option key={count}>{count}</option>
          ))}
        </SelectField>
        <SelectField
          label="Your position"
          value={setup.hero}
          onChange={(event) => set({ hero: Number(event.target.value) })}
        >
          {seats.map((seat, index) => (
            <option key={seat} value={index}>
              {seat}
            </option>
          ))}
        </SelectField>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Your cards</h2>
        <div className="flex items-center gap-2">
          {[0, 1].map((place) => {
            const card = setup.cards[place]
            return (
              <button
                key={place}
                type="button"
                aria-label={
                  card === undefined
                    ? `Choose card ${place + 1}`
                    : `Take back the ${cardName(card)}`
                }
                onClick={() => {
                  set({ cards: setup.cards.filter((other) => other !== card) })
                  setPicking(true)
                }}
                className={
                  card === undefined
                    ? 'aspect-[280/401] w-14 rounded-lg border-2 border-dashed border-outline/50'
                    : 'w-14'
                }
              >
                {card !== undefined && (
                  <PlayingCard card={card} className="w-full" />
                )}
              </button>
            )
          })}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {chipField('Small blind', 'smallBlind')}
        {chipField('Big blind', 'bigBlind')}
        {chipField('Ante (big blind pays)', 'ante')}
        {chipField('Stacks', 'stack')}
      </div>

      <details>
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">
          Names and other stacks
        </summary>
        <ol className="mt-2 grid gap-3">
          {seats.map((seat, index) => (
            <li
              key={seat}
              className="grid grid-cols-[3.25rem_minmax(0,1fr)_7rem] items-end gap-3"
            >
              <span className="pb-2.5 text-sm font-semibold">{seat}</span>
              <TextField
                label="Name"
                aria-label={`Name of ${seat}`}
                maxLength={40}
                placeholder={index === setup.hero ? heroName : seat}
                value={setup.names[index] ?? ''}
                onChange={(event) => setAt('names', index, event.target.value)}
              />
              <TextField
                label="Stack"
                aria-label={`Stack of ${seat}`}
                inputMode="numeric"
                placeholder={setup.stack}
                value={setup.stacks[index] ?? ''}
                onChange={(event) => setAt('stacks', index, event.target.value)}
              />
            </li>
          ))}
        </ol>
      </details>

      {picking && setup.cards.length < 2 ? (
        <CardPicker
          used={new Set<Card>(setup.cards)}
          onTap={(card) => set({ cards: [...setup.cards, card] })}
        >
          <p className="font-semibold">Tap your two cards</p>
        </CardPicker>
      ) : (
        <div className="grid gap-2">
          <Button type="submit" size="lg">
            Start the hand
          </Button>
          <p role="alert" className="font-medium text-danger">
            {error}
          </p>
        </div>
      )}
    </form>
  )
}
