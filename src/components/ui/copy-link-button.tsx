import { Copy } from 'lucide-react'
import { sileo } from 'sileo'
import { Button } from './button'

export function CopyLinkButton({ path }: { path: string }) {
  return (
    <Button
      variant="outline"
      onClick={() => {
        const url = `${window.location.origin}${path}`
        void navigator.clipboard
          .writeText(url)
          .then(() => sileo.success({ title: 'Link copied' }))
          .catch(() => sileo.info({ title: url }))
      }}
    >
      <Copy /> Copy the link
    </Button>
  )
}
