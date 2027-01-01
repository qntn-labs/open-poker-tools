import { useRouter } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { sileo } from 'sileo'
import { errorMessage, isConnectionError } from '#/lib/errors'

/**
 * Runs a server call from a button: ignores a second tap while it is busy,
 * shows what went wrong, and reloads the page's data afterwards.
 */
export function useAction() {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const busy = useRef(false)

  async function run<T>(call: () => Promise<T>, done?: string) {
    if (busy.current) return undefined
    busy.current = true
    setPending(true)
    let reload = true
    try {
      const result = await call()
      if (done) sileo.success({ title: done })
      return { result }
    } catch (error) {
      // Without a connection this would swap the page for an error.
      reload = !isConnectionError(error)
      sileo.error({ title: errorMessage(error) })
      return undefined
    } finally {
      // Also after a failure: it often means someone else changed the page.
      if (reload) await router.invalidate()
      busy.current = false
      setPending(false)
    }
  }
  return { run, pending }
}
