import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { Dialog } from '#/components/ui/dialog'
import { SelectField, TextField } from '#/components/ui/field'
import { useAction } from '#/hooks/use-action'
import { saveCashGame } from '#/lib/cash/cash.functions'
import type { CashGamePage } from '#/lib/cash/cash.server'
import { cashGameSchema } from '#/lib/cash/schemas'
import { moneyInput, parseMoney } from '#/lib/format'
import { toLocalInput } from '#/lib/tournaments/form'
import { CURRENCIES } from '#/lib/tournaments/schemas'
import { formText } from '#/lib/utils'

type Game = Pick<
  CashGamePage['game'],
  'name' | 'stakes' | 'currency' | 'buyInCents'
>

/** Starts a cash game now, or changes one. */
export function CashForm({
  target,
  initial,
  startsAt,
  onClose,
}: {
  target: { id: string } | { clubId: string }
  /** For a new game, the last one of the club: it is often the same again. */
  initial: Game | undefined
  startsAt?: Date
  onClose: () => void
}) {
  const router = useRouter()
  const { run, pending } = useAction()
  const [error, setError] = useState('')
  const [when] = useState(() => toLocalInput(startsAt ?? new Date()))
  const isNew = 'clubId' in target

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const text = (name: string) => formText(data, name)
    const checked = cashGameSchema.safeParse({
      name: text('name'),
      stakes: text('stakes'),
      startsAt: new Date(text('startsAt')),
      currency: text('currency'),
      buyInCents: parseMoney(text('buyIn')) ?? Number.NaN,
    })
    if (!checked.success) {
      setError(checked.error.issues[0]?.message ?? 'Check the form')
      return
    }
    void run(async () => {
      // The server checks the text again, so it gets what was typed.
      const values = { ...checked.data, stakes: text('stakes') }
      const { id } = await saveCashGame({ data: { target, values } })
      onClose()
      if (isNew) await router.navigate({ to: '/cash/$id', params: { id } })
    })
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={isNew ? 'New cash game' : 'Edit cash game'}
    >
      <form onSubmit={submit} className="grid gap-4">
        <TextField
          name="name"
          label="Name"
          required
          maxLength={80}
          defaultValue={initial?.name ?? 'Cash game'}
        />
        <TextField
          name="startsAt"
          label="Started"
          type="datetime-local"
          required
          defaultValue={when}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            name="stakes"
            label="Blinds"
            placeholder="1/2"
            maxLength={40}
            defaultValue={initial?.stakes ?? ''}
          />
          <SelectField
            name="currency"
            label="Currency"
            defaultValue={initial?.currency ?? 'EUR'}
          >
            {CURRENCIES.map((currency) => (
              <option key={currency}>{currency}</option>
            ))}
          </SelectField>
        </div>
        <TextField
          name="buyIn"
          label="Usual buy-in"
          hint="One tap adds this much. Any other amount works too."
          inputMode="decimal"
          required
          defaultValue={initial ? moneyInput(initial.buyInCents) : '50'}
        />
        <p role="alert" className="font-medium text-danger empty:hidden">
          {error}
        </p>
        <Button type="submit" disabled={pending}>
          {isNew ? 'Start cash game' : 'Save changes'}
        </Button>
      </form>
    </Dialog>
  )
}
