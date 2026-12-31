import { useEffect, useState } from 'react'
import type { EquityInput, EquityResult } from '#/lib/poker/equity'

/** Works out equity in a web worker, so the page stays responsive. */
export function useEquity(input: EquityInput | null) {
  const [state, setState] = useState<{
    key: string
    result: EquityResult
  } | null>(null)
  const key = input ? JSON.stringify(input) : null

  useEffect(() => {
    if (!key) return
    const worker = new Worker(
      new URL('../lib/poker/equity.worker.ts', import.meta.url),
      { type: 'module' },
    )
    worker.addEventListener('message', (event: MessageEvent<EquityResult>) =>
      setState({ key, result: event.data }),
    )
    worker.postMessage(JSON.parse(key) as EquityInput)
    // Changing a card makes the answer useless, so stop working on it.
    return () => worker.terminate()
  }, [key])

  return state && state.key === key ? state.result : null
}
