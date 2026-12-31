import { useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { Button } from './button'
import { Dialog } from './dialog'

/** Asks before doing something that cannot be undone. */
export function ConfirmButton({
  title,
  description,
  confirm,
  onConfirm,
  children,
  ...props
}: {
  title: string
  description: string
  confirm: string
  onConfirm: () => unknown
  children: ReactNode
} & Omit<ComponentProps<typeof Button>, 'onClick' | 'title'>) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button {...props} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setOpen(false)
              void onConfirm()
            }}
          >
            {confirm}
          </Button>
        </div>
      </Dialog>
    </>
  )
}
