import { useForm, useStore } from '@tanstack/react-form'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { sileo } from 'sileo'
import { Button } from '#/components/ui/button'
import { SelectField, TextAreaField, TextField } from '#/components/ui/field'
import { errorMessage } from '#/lib/errors'
import { currencySymbol } from '#/lib/format'
import { FIELD_OF, toInput } from '#/lib/tournaments/form'
import type { TournamentForm as Values } from '#/lib/tournaments/form'
import {
  isSameLevel,
  levelNumber,
  longestHours,
  PRESETS,
} from '#/lib/tournaments/levels'
import type { Level } from '#/lib/tournaments/levels'
import type { Visibility } from '#/lib/tournaments/permissions'
import { CURRENCIES, tournamentSchema } from '#/lib/tournaments/schemas'
import type { TournamentInput } from '#/lib/tournaments/schemas'
import { saveTournament } from '#/lib/tournaments/tournaments.functions'
import { cn } from '#/lib/utils'
import { BlindCalculator } from './blind-calculator'
import { LevelEditor } from './level-editor'

export const VISIBILITY_LABELS: Record<Visibility, string> = {
  unlisted: 'Anyone with the link',
  private: 'Private, only people you invite',
}

type Choices = {
  locations: Array<{ id: string; name: string }>
  series: Array<{
    id: string
    name: string
    locationId: string | null
    locationName: string | null
  }>
  structures: Array<{ id: string; name: string; levels: Level[] }>
}

/** The names of every field whose value is plain text. */
type TextName = {
  [Key in keyof Values]: Values[Key] extends string ? Key : never
}[keyof Values]

export function describeLevels(levels: Level[]) {
  const count = levelNumber(levels, levels.length - 1)
  return `${count} levels, ${longestHours(levels)}`
}

export function TournamentForm({
  id,
  initial,
  started,
  choices,
}: {
  id: string | null
  initial: Values
  started: boolean
  choices: Choices
}) {
  const router = useRouter()
  const [advanced, setAdvanced] = useState(id !== null)
  const [refused, setRefused] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)
  // The button is at the end of a long form, and the error can be far above it.
  useEffect(() => {
    if (refused === 0) return
    const wrong = formRef.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"], [role="alert"]:not(:empty)',
    )
    wrong?.focus({ preventScroll: true })
    wrong?.scrollIntoView({ block: 'center' })
  }, [refused])
  const form = useForm({
    defaultValues: initial,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = tournamentSchema.safeParse(toInput(value))
        if (parsed.success) return undefined
        const fields: Record<string, string> = {}
        for (const issue of parsed.error.issues) {
          const key = issue.path[0] as keyof TournamentInput
          fields[FIELD_OF[key] ?? key] ??=
            key === 'levels' && typeof issue.path[1] === 'number'
              ? `Row ${issue.path[1] + 1}: ${issue.message}`
              : issue.message
        }
        // Every field after the first few sits under More settings.
        setAdvanced(true)
        return { fields }
      },
    },
    onSubmitInvalid: () => setRefused((count) => count + 1),
    onSubmit: async ({ value }) => {
      try {
        const saved = await saveTournament({
          data: { id, values: toInput(value) },
        })
        await router.invalidate()
        await router.navigate({
          to: '/tournaments/$id',
          params: { id: saved.id },
        })
      } catch (error) {
        sileo.error({ title: errorMessage(error) })
      }
    },
  })
  const values = useStore(form.store, (state) => state.values)
  const levelsError = useStore(
    form.store,
    (state) => state.fieldMeta.levels?.errors[0],
  )
  const symbol = currencySymbol(values.currency)
  const series = choices.series.find((row) => row.id === values.seriesId)
  const locations =
    series?.locationId &&
    !choices.locations.some((row) => row.id === series.locationId)
      ? [
          ...choices.locations,
          {
            id: series.locationId,
            name: series.locationName ?? 'Series place',
          },
        ]
      : choices.locations

  const text = (
    name: TextName,
    label: string,
    props: Partial<React.ComponentProps<typeof TextField>> = {},
  ) => (
    <form.Field name={name}>
      {(field) => (
        <TextField
          label={label}
          value={field.state.value}
          onBlur={field.handleBlur}
          onChange={(event) => field.handleChange(event.target.value)}
          error={field.state.meta.errors[0]?.toString()}
          {...props}
        />
      )}
    </form.Field>
  )

  const structureOptions = [
    ...PRESETS.map((preset) => ({
      ...preset,
      summary: `${preset.levels[0]?.minutes} minute levels, ${longestHours(preset.levels)}`,
    })),
    ...choices.structures.map((structure) => ({
      ...structure,
      summary: describeLevels(structure.levels),
      startingStack: null,
      lateRegLevels: null,
    })),
  ]
  const sameLevels = (levels: Level[]) =>
    levels.length === values.levels.length &&
    levels.every((level, index) => {
      const other = values.levels[index]
      return (
        isSameLevel(level, other) && (level.note ?? '') === (other?.note ?? '')
      )
    })
  const custom = !structureOptions.some((option) => sameLevels(option.levels))

  return (
    <form
      ref={formRef}
      noValidate
      className="grid max-w-3xl gap-8"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {text('name', 'Name', {
          placeholder: 'Friday night poker',
          className: 'sm:col-span-2',
        })}
        {text('startsAt', 'Starts', { type: 'datetime-local' })}
        <SelectField
          label="Place"
          value={values.locationId}
          onChange={(event) =>
            form.setFieldValue('locationId', event.target.value)
          }
          hint={
            locations.length === 0
              ? 'Save places under Account to choose them here.'
              : undefined
          }
        >
          <option value="">Not set</option>
          {locations.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name}
            </option>
          ))}
        </SelectField>
        {text('buyIn', 'Buy-in', {
          inputMode: 'decimal',
          prefix: symbol,
          disabled: started,
          hint: '0 for a free game.',
        })}
        <SelectField
          label="Who can see it"
          value={values.visibility}
          onChange={(event) =>
            form.setFieldValue('visibility', event.target.value as Visibility)
          }
        >
          {Object.entries(VISIBILITY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
      </div>

      <fieldset>
        <legend className="font-title mb-2.5 text-lg">Pace</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {structureOptions.map((option) => {
            const chosen = sameLevels(option.levels)
            return (
              <label
                key={option.id}
                className={cn(
                  'panel cursor-pointer bg-card p-4 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
                  chosen && 'border-primary bg-primary-soft',
                )}
              >
                <input
                  type="radio"
                  name="pace"
                  className="sr-only"
                  checked={chosen}
                  onChange={() => {
                    form.setFieldValue('levels', option.levels)
                    if (option.lateRegLevels !== null) {
                      form.setFieldValue(
                        'lateRegLevels',
                        String(option.lateRegLevels),
                      )
                    }
                    if (option.startingStack !== null && !started) {
                      form.setFieldValue(
                        'startingStack',
                        String(option.startingStack),
                      )
                    }
                  }}
                />
                <span className="block font-semibold">{option.name}</span>
                <span className={'text-muted-foreground'}>
                  {option.summary}
                </span>
              </label>
            )
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <BlindCalculator
            startingStack={values.startingStack}
            stackFixed={started}
            onUse={(levels, startingStack) => {
              form.setFieldValue('levels', levels)
              if (!started) {
                form.setFieldValue('startingStack', String(startingStack))
              }
            }}
          />
          {custom && (
            <p className="text-muted-foreground">
              Your own blinds: {describeLevels(values.levels)}
            </p>
          )}
        </div>
      </fieldset>

      <details
        open={advanced}
        onToggle={(event) => setAdvanced(event.currentTarget.open)}
        className="group"
      >
        <summary className="font-title w-fit rounded-md text-lg">
          More settings
        </summary>
        <div className="mt-4 grid gap-8">
          <div className="grid gap-4 sm:grid-cols-2">
            {text('startingStack', 'Starting stack', {
              inputMode: 'numeric',
              disabled: started,
            })}
            {text('maxPlayers', 'Player limit', {
              inputMode: 'numeric',
              placeholder: 'No limit',
              hint: 'Later players join a waiting list.',
            })}
            {text('signUpOpensAt', 'Sign-up opens', {
              type: 'datetime-local',
              hint: 'Empty opens it right away.',
            })}
            {text('lateRegLevels', 'Late entry, in levels', {
              inputMode: 'numeric',
              hint: '0 means nobody can join once play starts.',
            })}
            {text('maxReentries', 'Re-entries per player', {
              inputMode: 'numeric',
              hint: 'Allowed while late entry is open.',
            })}
            {text('maxRebuys', 'Rebuys per player', {
              inputMode: 'numeric',
              hint: 'More chips without going out, while late entry is open. 0 for none.',
            })}
            {values.maxRebuys.trim() !== '0' && (
              <>
                {text('rebuyPrice', 'Rebuy price', {
                  inputMode: 'decimal',
                  prefix: symbol,
                  placeholder: values.buyIn || '0',
                  hint:
                    values.bountyType === 'none'
                      ? undefined
                      : 'All of it goes to the prize pool, none to the bounty.',
                })}
                {text('rebuyChips', 'Rebuy chips', {
                  inputMode: 'numeric',
                  placeholder: values.startingStack,
                })}
              </>
            )}
            <SelectField
              label="Add-on"
              value={values.addOn}
              onChange={(event) =>
                form.setFieldValue(
                  'addOn',
                  event.target.value as Values['addOn'],
                )
              }
              hint="Extra chips, until one level after late entry closes."
            >
              <option value="none">No add-on</option>
              <option value="once">One per player</option>
            </SelectField>
            {values.addOn === 'once' && (
              <>
                {text('addOnPrice', 'Add-on price', {
                  inputMode: 'decimal',
                  prefix: symbol,
                  placeholder: values.buyIn || '0',
                })}
                {text('addOnChips', 'Add-on chips', {
                  inputMode: 'numeric',
                  placeholder: values.startingStack,
                })}
              </>
            )}
            {text('seatsPerTable', 'Seats per table', { inputMode: 'numeric' })}
            <SelectField
              label="Currency"
              value={values.currency}
              disabled={started}
              onChange={(event) =>
                form.setFieldValue(
                  'currency',
                  event.target.value as Values['currency'],
                )
              }
            >
              {CURRENCIES.map((currency) => (
                <option key={currency}>{currency}</option>
              ))}
            </SelectField>
            <SelectField
              label="Bounties"
              value={values.bountyType}
              disabled={started}
              onChange={(event) =>
                form.setFieldValue(
                  'bountyType',
                  event.target.value as Values['bountyType'],
                )
              }
            >
              <option value="none">No bounties</option>
              <option value="fixed">Fixed: the full bounty per knockout</option>
              <option value="progressive">
                Progressive: half now, half on your head
              </option>
            </SelectField>
            {values.bountyType !== 'none' &&
              text('bounty', 'Bounty, out of the buy-in', {
                inputMode: 'decimal',
                prefix: symbol,
                disabled: started,
              })}
            {text('payouts', 'Payouts in %', {
              placeholder: 'Automatic',
              hint: 'For example 50, 30, 20. Empty follows the number of entries.',
            })}
            {choices.series.length > 0 && (
              <SelectField
                label="Series"
                value={values.seriesId}
                onChange={(event) => {
                  form.setFieldValue('seriesId', event.target.value)
                  const chosen = choices.series.find(
                    (row) => row.id === event.target.value,
                  )
                  if (chosen?.locationId && !values.locationId) {
                    form.setFieldValue('locationId', chosen.locationId)
                  }
                }}
              >
                <option value="">None</option>
                {choices.series.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </SelectField>
            )}
            <form.Field name="description">
              {(field) => (
                <TextAreaField
                  className="sm:col-span-2"
                  label="Notes for players"
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  error={field.state.meta.errors[0]?.toString()}
                />
              )}
            </form.Field>
          </div>
          <div>
            <h3 className="mb-2 font-semibold">Blind levels</h3>
            <LevelEditor
              levels={values.levels}
              onChange={(levels) => form.setFieldValue('levels', levels)}
            />
            <p
              role="alert"
              tabIndex={-1}
              className="mt-2 font-medium text-danger empty:hidden"
            >
              {levelsError?.toString()}
            </p>
          </div>
        </div>
      </details>

      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(submitting) => (
          <Button
            type="submit"
            size="lg"
            className="w-full sm:w-fit"
            disabled={submitting}
          >
            {id ? 'Save changes' : 'Create game'}
          </Button>
        )}
      </form.Subscribe>
    </form>
  )
}
