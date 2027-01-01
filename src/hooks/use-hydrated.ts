import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** False on the server and for the first render in the browser. */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}
