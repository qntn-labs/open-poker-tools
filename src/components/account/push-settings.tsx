import { Bell, BellOff } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useAction } from '#/hooks/use-action'
import { usePush } from '#/hooks/use-push'

export function PushSettings({ publicKey }: { publicKey: string }) {
  const { state, turnOn, turnOff } = usePush(publicKey)
  const { run, pending } = useAction()
  return (
    <div className="grid gap-3">
      <p className="text-muted-foreground">
        {state === 'unsupported'
          ? 'This browser cannot show notifications. On an iPhone or iPad, first add this site to your home screen, then open it from there.'
          : state === 'denied'
            ? 'Notifications are blocked for this site. Allow them in your browser settings.'
            : 'Hear about invitations, changes to your games, a free place, and your seat during a game. This button is for this device, the choices below are for all of them.'}
      </p>
      {state === 'off' && (
        <Button
          variant="outline"
          className="w-fit"
          disabled={pending}
          onClick={() => void run(turnOn)}
        >
          <Bell /> Turn on notifications
        </Button>
      )}
      {state === 'on' && (
        <Button
          variant="outline"
          className="w-fit"
          disabled={pending}
          onClick={() => void run(turnOff)}
        >
          <BellOff /> Turn off notifications
        </Button>
      )}
    </div>
  )
}
