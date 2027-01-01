import { useEffect, useState } from 'react'
import {
  subscribePush,
  unsubscribePush,
} from '#/lib/notifications/notifications.functions'

type PushState = 'loading' | 'unsupported' | 'denied' | 'off' | 'on'

const isSupported = () =>
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window

async function currentSubscription() {
  if (!isSupported()) return null
  const registration = await navigator.serviceWorker.getRegistration('/sw.js')
  return (await registration?.pushManager.getSubscription()) ?? null
}

/** Also used on sign-out, so the next person does not get your messages. */
export async function turnOffPush() {
  const subscription = await currentSubscription()
  if (!subscription) return
  await unsubscribePush({ data: { endpoint: subscription.endpoint } })
  await subscription.unsubscribe()
}

export function usePush(publicKey: string) {
  const [state, setState] = useState<PushState>('loading')

  useEffect(() => {
    void currentSubscription().then((subscription) =>
      setState(
        !isSupported()
          ? 'unsupported'
          : Notification.permission === 'denied'
            ? 'denied'
            : subscription
              ? 'on'
              : 'off',
      ),
    )
  }, [])

  return {
    state,
    turnOn: async () => {
      if ((await Notification.requestPermission()) !== 'granted') {
        setState('denied')
        return
      }
      await navigator.serviceWorker.register('/sw.js')
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: publicKey,
      })
      const { endpoint, keys } = subscription.toJSON()
      await subscribePush({
        data: {
          endpoint: endpoint ?? '',
          keys: { p256dh: keys?.p256dh ?? '', auth: keys?.auth ?? '' },
        },
      })
      setState('on')
    },
    turnOff: async () => {
      await turnOffPush()
      setState('off')
    },
  }
}
