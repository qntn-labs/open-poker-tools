import { useEffect } from 'react'

/** Keeps the screen on, where the browser allows it. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let gone = false
    const request = async () => {
      // The browser drops the lock whenever the page is hidden.
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock?.request('screen')
        if (gone) await lock?.release()
      } catch {
        // Low battery, or not supported: the clock works without it.
      }
    }
    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [])
}
