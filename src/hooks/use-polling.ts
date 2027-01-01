import { useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'

/** Reloads one route's data every few seconds while its page is on screen. */
export function usePolling(routeId: string, everyMs: number, enabled = true) {
  const router = useRouter()
  useEffect(() => {
    if (!enabled) return
    const reload = () => {
      if (document.visibilityState !== 'visible') return
      void router.invalidate({ filter: (match) => match.routeId === routeId })
    }
    const timer = setInterval(reload, everyMs)
    document.addEventListener('visibilitychange', reload)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', reload)
    }
  }, [router, routeId, everyMs, enabled])
}
