import { calculateEquity } from './equity'
import type { EquityInput } from './equity'

self.addEventListener('message', (event: MessageEvent<EquityInput>) => {
  self.postMessage(calculateEquity(event.data))
})
