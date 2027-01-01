import { isNotFound, isRedirect, useRouter } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

const TIMEOUT_MS = 10_000

/**
 * Keeps a page's data fresh while it is on screen. `loaded` is what the route
 * loaded, and `load` reads it again.
 *
 * When a read fails, the page keeps what it has and tries again: a short drop
 * of the wifi must not take the clock off the TV. That is why this does not go
 * through the router, which would show its error page instead.
 */
export function useLive<T>(
  loaded: T,
  load: (signal: AbortSignal) => Promise<T>,
  everyMs: number,
) {
  const router = useRouter()
  const [latest, setLatest] = useState({ loaded, data: loaded })
  const [offline, setOffline] = useState(false)
  const read = useRef(load)
  useEffect(() => {
    read.current = load
  })

  useEffect(() => {
    let busy = false
    let gone = false
    const refresh = async () => {
      if (busy || document.visibilityState !== 'visible') return
      busy = true
      try {
        const data = await read.current(AbortSignal.timeout(TIMEOUT_MS))
        if (gone) return
        setLatest({ loaded, data })
        setOffline(false)
      } catch (error) {
        if (gone) return
        // Deleted, or no longer yours: the router knows what to show.
        if (isNotFound(error) || isRedirect(error)) void router.invalidate()
        else setOffline(true)
      } finally {
        busy = false
      }
    }
    const timer = setInterval(refresh, everyMs)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    return () => {
      gone = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [router, loaded, everyMs])

  // After an action the router loads the page itself, and that is newer.
  return { data: latest.loaded === loaded ? latest.data : loaded, offline }
}
