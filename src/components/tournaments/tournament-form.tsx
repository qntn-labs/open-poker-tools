import { useForm, useStore } from '@tanstack/react-form'
import { useRouter } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { sileo } from 'sileo'
import { PlaceForm } from '#/components/library/place-form'
import { Button } from '#/components/ui/button'
import { Dialog } from '#/components/ui/dialog'
import { SelectField, TextAreaField, TextField } from '#/components/ui/field'
import { errorMessage } from '#/lib/errors'
import { currencySymbol, formatChips, plural } from '#/lib/format'
import { clubDefaults, FIELD_OF, toInput } from '#/lib/tournaments/form'
import type { TournamentForm as Values } from '#/lib/tournaments/form'
import {
  isSameLevel,
  levelNumber,
  longestHours,
  PRESETS,
} from '#/lib/tournaments/levels'
import type { Level } from '#/lib/tournaments/levels'
import type { ClubVisibility } from '#/lib/clubs/roles'
import type { Visibility } from '#/lib/tournaments/permissions'
import { CURRENCIES, tournamentSchema } from '#/lib/tournaments/schemas'
import type { TournamentInput } from '#/lib/tournaments/schemas'
import { saveTournament } from '#/lib/tournaments/tournaments.functions'
import { cn } from '#/lib/utils'
import { BlindCalculator } from './blind-calculator'
import { LevelEditor } from './level-editor'

const VISIBILITY_LABELS: Record<Visibility, string> = {
  unlisted: 'Anyone with the link',
  members: 'Members of the club',
  private: 'Private, only people you invite',
}

/** Not the id of a place, but the way to add one. */
const NEW_PLACE = 'new'

type Choices = {
  locations: Array<{ id: string; name: string }>
  clubs: Array<{
    id: string
    name: string
    visibility: ClubVisibility
    seasons: Array<{ id: string; name: string; endedAt: Date | null }>
    locationId: string | null
    locationName: string | null
  }>
  structures: Array<{ id: string; name: string; levels: Level[] }>
}

const GROUPS = ['chips', 'prizes', 'tables', 'blinds', 'notes'] as const
type Group = (typeof GROUPS)[number]
/** The fields that are not in sight until their group is opened. */
const GROUP_OF: Partial<Record<keyof Values, Group>> = {
  startingStack: 'chips',
  lateRegLevels: 'chips',
  maxReentries: 'chips',
  maxRebuys: 'chips',
  rebuyPrice: 'chips',
  rebuyChips: 'chips',
  addOn: 'chips',
  addOnPrice: 'chips',
  addOnChips: 'chips',
  bountyType: 'prizes',
  bounty: 'prizes',
  payouts: 'prizes',
  currency: 'prizes',
  maxPlayers: 'tables',
  seatsPerTable: 'tables',
  signUpOpensAt: 'tables',
  levels: 'blinds',
  description: 'notes',
}

/** What each closed group holds, so nobody has to open it to check. */
function summaries(values: Values): Record<Group, string> {
  const late = Number(values.lateRegLevels)
  const join = (...parts: Array<string | false>) =>
    parts.filter(Boolean).join(' · ')
  return {
    chips: join(
      `${formatChips(Number(values.startingStack) || 0)} chips`,
      late > 0 ? `late entry for ${plural(late, 'level')}` : 'no late entry',
      late > 0 &&
        Number(values.maxReentries) > 0 &&
        plural(Number(values.maxReentries), 're-entry', 're-entries'),
      late > 0 &&
        Number(values.maxRebuys) > 0 &&
        plural(Number(values.maxRebuys), 'rebuy'),
      values.addOn === 'once' && 'add-on',
    ),
    prizes: join(
      values.payouts.trim() ? `${values.payouts} %` : 'Automatic payouts',
      values.bountyType === 'none'
        ? 'no bounties'
        : `${values.bountyType} bounties`,
      values.currency,
    ),
    tables: join(
      values.maxPlayers.trim()
        ? `Up to ${plural(Number(values.maxPlayers), 'player')}`
        : 'No player limit',
      `${values.seatsPerTable} per table`,
      values.signUpOpensAt !== '' && 'sign-up opens later',
    ),
    blinds: describeLevels(values.levels),
    notes: values.description.trim() || 'None',
  }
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
  const [open, setOpen] = useState<ReadonlySet<Group>>(new Set())
  const [addingPlace, setAddingPlace] = useState(false)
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
        const wrong = Object.keys(fields).flatMap(
          (field) => GROUP_OF[field as keyof Values] ?? [],
        )
        setOpen((before) => new Set([...before, ...wrong]))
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
  const club = choices.clubs.find((row) => row.id === values.clubId)
  const openSeasons = (club?.seasons ?? []).filter(
    (row) => !row.endedAt || row.id === initial.seasonId,
  )
  const locations =
    club?.locationId &&
    !choices.locations.some((row) => row.id === club.locationId)
      ? [
          ...choices.locations,
          {
            id: club.locationId,
            name: club.locationName ?? 'Place of the club',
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
  const summary = summaries(values)
  const group = (key: Group) => ({
    summary: summary[key],
    open: open.has(key),
    onToggle: (to: boolean) =>
      setOpen((before) => {
        if (before.has(key) === to) return before
        const next = new Set(before)
        if (to) next.add(key)
        else next.delete(key)
        return next
      }),
  })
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
    <>
      <form
        ref={formRef}
        noValidate
        className="grid max-w-3xl grid-cols-1 gap-8"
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
          {choices.clubs.length > 0 && (
            <SelectField
              label="Club"
              value={values.clubId}
              onChange={(event) => {
                const chosen = choices.clubs.find(
                  (row) => row.id === event.target.value,
                )
                const next = clubDefaults(chosen, values)
                form.setFieldValue('clubId', next.clubId)
                form.setFieldValue('seasonId', next.seasonId)
                form.setFieldValue('locationId', next.locationId)
                form.setFieldValue('visibility', next.visibility)
              }}
            >
              <option value="">None</option>
              {choices.clubs.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </SelectField>
          )}
          {club && openSeasons.length > 0 && (
            <SelectField
              label="Season"
              value={values.seasonId}
              hint="Counts for the leaderboard of this season."
              onChange={(event) =>
                form.setFieldValue('seasonId', event.target.value)
              }
            >
              <option value="">None</option>
              {openSeasons.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </SelectField>
          )}
          <SelectField
            label="Place"
            value={values.locationId}
            onChange={(event) => {
              if (event.target.value === NEW_PLACE) setAddingPlace(true)
              else form.setFieldValue('locationId', event.target.value)
            }}
          >
            <option value="">Not set</option>
            {locations.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
            <option value={NEW_PLACE}>Add a new place…</option>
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
            {Object.entries(VISIBILITY_LABELS)
              .filter(([value]) => value !== 'members' || values.clubId)
              .map(([value, label]) => (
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

        <div className="rows">
          <SettingsGroup title="Chips and rebuys" {...group('chips')}>
            <div className="grid gap-4 sm:grid-cols-2">
              {text('startingStack', 'Starting stack', {
                inputMode: 'numeric',
                disabled: started,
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
            </div>
          </SettingsGroup>
          <SettingsGroup title="Prizes" {...group('prizes')}>
            <div className="grid gap-4 sm:grid-cols-2">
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
                <option value="fixed">
                  Fixed: the full bounty per knockout
                </option>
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
            </div>
          </SettingsGroup>
          <SettingsGroup title="Tables" {...group('tables')}>
            <div className="grid gap-4 sm:grid-cols-2">
              {text('maxPlayers', 'Player limit', {
                inputMode: 'numeric',
                placeholder: 'No limit',
                hint: 'Later players join a waiting list.',
              })}
              {text('signUpOpensAt', 'Sign-up opens', {
                type: 'datetime-local',
                hint: 'Empty opens it right away.',
              })}
              {text('seatsPerTable', 'Seats per table', {
                inputMode: 'numeric',
              })}
            </div>
          </SettingsGroup>
          <SettingsGroup title="Blinds" {...group('blinds')}>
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
          </SettingsGroup>
          <SettingsGroup title="Notes for players" {...group('notes')}>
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
          </SettingsGroup>
        </div>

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
      {/* Outside the form: saving a place must not save the game. */}
      <Dialog
        open={addingPlace}
        onOpenChange={setAddingPlace}
        title="New place"
        description="It is saved under Account, for your next games."
      >
        <PlaceForm
          clubs={choices.clubs}
          place={null}
          onDone={(saved) => {
            if (saved) form.setFieldValue('locationId', saved.id)
            setAddingPlace(false)
          }}
        />
      </Dialog>
    </>
  )
}

function SettingsGroup({
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  title: string
  summary: string
  open: boolean
  onToggle: (open: boolean) => void
  children: ReactNode
}) {
  return (
    <details
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
      className="group"
    >
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="font-title block text-lg">{title}</span>
          <span className="block truncate text-muted-foreground group-open:hidden">
            {summary}
          </span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="pt-2 pb-6">{children}</div>
    </details>
  )
}
