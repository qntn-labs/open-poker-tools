import { Copy, Share2 } from 'lucide-react'
import { sileo } from 'sileo'
import { useHydrated } from '#/hooks/use-hydrated'
import { Button } from './button'

/**
 * Opens the share sheet of a phone, with WhatsApp and the rest, and the text
 * filled in. Computers copy the link.
 */
export function ShareLinkButton({
  path,
  text,
}: {
  path: string
  /** What to say about it, before the link. */
  text: string
}) {
  const hydrated = useHydrated()
  const canShare =
    hydrated &&
    typeof navigator.share === 'function' &&
    window.matchMedia('(pointer: coarse)').matches

  function copy(url: string) {
    void navigator.clipboard
      .writeText(url)
      .then(() => sileo.success({ title: 'Link copied' }))
      .catch(() => sileo.info({ title: url }))
  }
  return (
    <Button
      variant="outline"
      onClick={() => {
        const url = `${window.location.origin}${path}`
        if (!canShare) return copy(url)
        navigator.share({ text, url }).catch((error: unknown) => {
          // Closing the sheet is not a problem to solve.
          const closed =
            error instanceof DOMException && error.name === 'AbortError'
          if (!closed) copy(url)
        })
      }}
    >
      {canShare ? <Share2 /> : <Copy />}
      {canShare ? 'Share the link' : 'Copy the link'}
    </Button>
  )
}
