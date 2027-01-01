import { getRouteApi, useRouter } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '#/components/layout/app-shell'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { CopyLinkButton } from '#/components/ui/copy-link-button'
import { TextAreaField, TextField } from '#/components/ui/field'
import { Section } from '#/components/ui/section'
import { useAction } from '#/hooks/use-action'
import { formatChips } from '#/lib/format'
import { playerName, replay } from '#/lib/hands/engine'
import type { Step } from '#/lib/hands/engine'
import {
  deleteHand,
  shareHand,
  updateHandDetails,
} from '#/lib/hands/hands.functions'
import { cn, formText } from '#/lib/utils'
import { HandTable } from './hand-table'

const route = getRouteApi('/_app/hands/$id')

export function HandPage() {
  const page = route.useLoaderData()
  const { hand } = page
  const { steps, next } = replay(hand)
  const won = next.type === 'done' ? next.won : null
  // One more than the actions: the last stop shows the cards and who won.
  const [at, setAt] = useState(0)
  const atEnd = at === steps.length
  const step = steps[Math.min(at, steps.length - 1)]
  if (!step) return null

  const say = ({ player, text }: Step) =>
    player === null ? text : `${playerName(hand, player)} ${text}`
  const winners = (won ?? []).flatMap((chips, player) =>
    chips > 0 ? `${playerName(hand, player)} gets ${formatChips(chips)}` : [],
  )
  const ending = winners.join(', ')

  return (
    <>
      <PageHeader
        title={page.title}
        intro={
          <>
            {page.note && (
              <p className="mb-1.5 whitespace-pre-line">{page.note}</p>
            )}
            <p>
              Blinds {formatChips(hand.smallBlind)}/{formatChips(hand.bigBlind)}
              {hand.ante > 0 && `, ante ${formatChips(hand.ante)}`}
              {!page.isOwner && `. Recorded by ${page.owner ?? 'a player'}`}
            </p>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <div className="grid grid-cols-1 gap-4">
          <HandTable
            hand={hand}
            table={step.table}
            turn={atEnd ? null : step.player}
            won={atEnd ? won : null}
          />
          <div className="thumb-bar flex items-center gap-3 lg:static lg:mx-0 lg:border-0 lg:p-0">
            <Button
              variant="outline"
              size="icon"
              aria-label="Step back"
              disabled={at === 0}
              onClick={() => setAt(at - 1)}
            >
              <ChevronLeft />
            </Button>
            <output className="min-w-0 flex-1 text-center font-semibold">
              {atEnd ? ending : say(step)}
            </output>
            <Button
              size="icon"
              aria-label="Next step"
              disabled={atEnd}
              onClick={() => setAt(at + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-8">
          <Section title="What happened">
            <ol className="drawn divide-y divide-rule bg-card">
              {[...steps.map(say), ending].map((text, index) => (
                // oxlint-disable-next-line react/no-array-index-key -- steps never move
                <li key={index}>
                  <button
                    type="button"
                    aria-current={index === at ? 'step' : undefined}
                    onClick={() => setAt(index)}
                    className={cn(
                      'min-h-11 w-full px-4 py-2 text-left hover:bg-muted aria-[current=step]:bg-primary-soft',
                      steps[index]?.player === null && 'font-hand text-lg',
                    )}
                  >
                    {text}
                  </button>
                </li>
              ))}
            </ol>
          </Section>
          {page.isOwner && <OwnerPanel key={page.id} />}
        </div>
      </div>
    </>
  )
}

function OwnerPanel() {
  const { id, title, note, shared } = route.useLoaderData()
  const { run, pending } = useAction()
  const router = useRouter()
  return (
    <>
      <Section title="Share">
        <div className="grid gap-3">
          <p className="text-muted-foreground">
            {shared
              ? 'Anyone with the link can watch this hand, with the names, the cards below and your note.'
              : 'Only you can see this hand.'}
          </p>
          {shared && <CopyLinkButton path={`/hands/${id}`} />}
          <Button
            variant="outline"
            disabled={pending}
            onClick={() =>
              void run(() => shareHand({ data: { id, shared: !shared } }))
            }
          >
            {shared ? 'Stop sharing' : 'Share with a link'}
          </Button>
        </div>
      </Section>
      <Section title="Title and note">
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            const data = {
              id,
              title: formText(form, 'title'),
              note: formText(form, 'note'),
            }
            void run(() => updateHandDetails({ data }), 'Saved')
          }}
        >
          <TextField
            label="Title"
            name="title"
            required
            maxLength={80}
            defaultValue={title}
          />
          <TextAreaField
            label="Note"
            name="note"
            maxLength={2000}
            defaultValue={note ?? ''}
          />
          <Button type="submit" variant="outline" disabled={pending}>
            Save
          </Button>
        </form>
      </Section>
      <ConfirmButton
        variant="ghost"
        className="justify-self-start text-danger"
        disabled={pending}
        title="Delete this hand?"
        description="Links to it stop working. This cannot be undone."
        confirm="Delete"
        onConfirm={() =>
          run(async () => {
            await deleteHand({ data: { id } })
            await router.navigate({ to: '/hands' })
          })
        }
      >
        <Trash2 /> Delete this hand
      </ConfirmButton>
    </>
  )
}
