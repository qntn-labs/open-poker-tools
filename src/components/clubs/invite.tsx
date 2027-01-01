import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { renderSVG } from 'uqr'
import { Button } from '#/components/ui/button'
import { ConfirmButton } from '#/components/ui/confirm-button'
import { ShareLinkButton } from '#/components/ui/share-link-button'
import { Dialog } from '#/components/ui/dialog'
import { useAction } from '#/hooks/use-action'
import { resetInvite } from '#/lib/clubs/clubs.functions'
import type { ClubPage } from '#/lib/clubs/clubs.server'

/** The way in: a code to scan at the table, and a link to send. */
export function InviteButton({
  page: { club, inviteCode },
}: {
  page: ClubPage
}) {
  const [open, setOpen] = useState(false)
  const { run } = useAction()
  const path = `/clubs/${club.id}${inviteCode ? `?invite=${inviteCode}` : ''}`
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <UserPlus /> Invite
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Invite to ${club.name}`}
        description={
          club.approval
            ? 'People scan this or open the link, and you let them in.'
            : 'People scan this or open the link, and join right away.'
        }
      >
        <div className="grid justify-items-center gap-4">
          {open && <QrCode path={path} />}
          <ShareLinkButton path={path} text={`Join ${club.name}`} />
          {inviteCode && (
            <ConfirmButton
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              title="Make a new link?"
              description="The link and code you shared before stop working. Members stay in the club."
              confirm="Make a new link"
              onConfirm={() =>
                run(
                  () => resetInvite({ data: { id: club.id } }),
                  'The old link no longer works',
                )
              }
            >
              Make a new link
            </ConfirmButton>
          )}
        </div>
      </Dialog>
    </>
  )
}

/** Always black on white: many cameras cannot read it the other way around. */
function QrCode({ path }: { path: string }) {
  const svg = renderSVG(`${window.location.origin}${path}`, { border: 2 })
  return (
    <img
      src={`data:image/svg+xml,${encodeURIComponent(svg)}`}
      alt="QR code of the invite link"
      className="size-56 rounded-[10px] border border-rule"
    />
  )
}
