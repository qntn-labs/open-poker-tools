import { useRef } from 'react'
import { useViewer } from '#/components/layout/app-shell'
import { Avatar } from '#/components/ui/avatar'
import { Button } from '#/components/ui/button'
import { useAction } from '#/hooks/use-action'
import { removeAvatar, saveAvatar } from '#/lib/account/account.functions'

const SIZE = 256

/** Cuts the middle square out of a photo and shrinks it. */
async function toAvatar(file: File) {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('This file is not a picture your browser can open')
  })
  const side = Math.min(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Your browser cannot resize pictures')
  // JPEG has no transparency: without this, a logo gets a black background.
  context.fillStyle = 'white'
  context.fillRect(0, 0, SIZE, SIZE)
  context.drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  )
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1] ?? ''
}

export function AvatarForm() {
  const viewer = useViewer()
  const input = useRef<HTMLInputElement>(null)
  const { run, pending } = useAction()
  if (!viewer) return null
  return (
    <div className="flex items-center gap-4">
      <Avatar
        name={viewer.username}
        image={viewer.image}
        className="size-20 text-3xl"
      />
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Choose a picture"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file)
            void run(async () =>
              saveAvatar({ data: { jpeg: await toAvatar(file) } }),
            )
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => input.current?.click()}
        >
          {viewer.image ? 'Change picture' : 'Add a picture'}
        </Button>
        {viewer.image && (
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() => void run(() => removeAvatar())}
          >
            Remove
          </Button>
        )}
      </div>
    </div>
  )
}
