import { useEffect, useRef, useState } from 'react'

/** Rings when the level changes. Browsers need a tap before any sound. */
export function useLevelBell(level: number) {
  const audio = useRef<AudioContext | null>(null)
  const previous = useRef(level)
  const [on, setOn] = useState(false)

  useEffect(() => {
    if (previous.current !== level && audio.current) ring(audio.current)
    previous.current = level
  }, [level])

  async function toggle() {
    if (audio.current) {
      await audio.current.close()
      audio.current = null
      setOn(false)
      return
    }
    audio.current = new AudioContext()
    await audio.current.resume()
    ring(audio.current)
    setOn(true)
  }
  return { on, toggle }
}

function ring(audio: AudioContext) {
  for (const [delay, frequency] of [
    [0, 880],
    [0.22, 1175],
  ] as const) {
    const start = audio.currentTime + delay
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.35, start)
    gain.gain.exponentialRampToValueAtTime(0.001, start + 1.2)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(start)
    oscillator.stop(start + 1.2)
  }
}
