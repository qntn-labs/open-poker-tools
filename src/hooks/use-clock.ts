import { useEffect, useMemo, useState } from 'react'
import { readClock } from '#/lib/tournaments/clock'
import type { ClockState } from '#/lib/tournaments/clock'
import type { Level } from '#/lib/tournaments/levels'

/**
 * The tournament clock, ticking. It follows the server's time, not the
 * device's: a TV whose clock is minutes off still shows the right countdown.
 */
export function useClock(levels: Level[], clock: ClockState, serverNow: Date) {
  const [now, setNow] = useState(serverNow)
  const server = serverNow.getTime()

  useEffect(() => {
    const offset = server - Date.now()
    const tick = () => setNow(new Date(Date.now() + offset))
    tick()
    const timer = setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [server])

  return useMemo(
    () => ({ ...readClock(levels, clock, now), now }),
    [levels, clock, now],
  )
}
