import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useHydrated } from '#/hooks/use-hydrated'
import { cn } from '#/lib/utils'

const MODES = [
  { mode: 'light', label: 'Light', Icon: Sun },
  { mode: 'dark', label: 'Dark', Icon: Moon },
  { mode: 'auto', label: 'Same as device', Icon: Monitor },
] as const
type Mode = (typeof MODES)[number]['mode']

function storedMode(): Mode {
  if (typeof window === 'undefined') return 'auto'
  const stored = window.localStorage.getItem('theme')
  return stored === 'light' || stored === 'dark' ? stored : 'auto'
}

export function ThemeToggle() {
  const hydrated = useHydrated()
  const [mode, setMode] = useState(storedMode)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () =>
      document.documentElement.classList.toggle(
        'dark',
        mode === 'dark' || (mode === 'auto' && media.matches),
      )
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [mode])

  return (
    <fieldset className="panel inline-flex overflow-hidden bg-card">
      <legend className="sr-only">Theme</legend>
      {MODES.map(({ mode: option, label, Icon }) => (
        <label
          key={option}
          className={cn(
            'flex h-10 cursor-pointer items-center gap-2 px-3 text-sm font-medium has-focus-visible:bg-muted',
            hydrated &&
              mode === option &&
              'bg-primary text-primary-foreground has-focus-visible:bg-primary',
          )}
        >
          <input
            type="radio"
            name="theme"
            className="sr-only"
            checked={hydrated && mode === option}
            onChange={() => {
              window.localStorage.setItem('theme', option)
              setMode(option)
            }}
          />
          <Icon className="size-4" />
          {label}
        </label>
      ))}
    </fieldset>
  )
}
