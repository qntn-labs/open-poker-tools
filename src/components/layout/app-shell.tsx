import { Link, getRouteApi } from '@tanstack/react-router'
import { CircleUser, Layers, Percent, Spade, Trophy } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '#/components/ui/button'
import { Avatar } from '#/components/ui/avatar'

const rootApi = getRouteApi('__root__')

/** The signed-in person, or null. */
export function useViewer() {
  return rootApi.useLoaderData()
}

const NAV = [
  { to: '/tournaments', label: 'Tournaments', Icon: Trophy },
  { to: '/series', label: 'Series', Icon: Layers },
  { to: '/hands', label: 'Hands', Icon: Spade },
  { to: '/equity', label: 'Equity', Icon: Percent },
] as const

const tab =
  'flex flex-1 flex-col items-center gap-0.5 py-2 text-[0.6875rem] font-medium text-muted-foreground aria-[current=page]:text-primary'

export function AppShell({ children }: { children: ReactNode }) {
  const viewer = useViewer()
  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <header className="border-b-2 border-outline bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <img src="/logo.webp" alt="" width={36} height={36} />
            <span className="font-hand truncate text-lg">Open Poker Tools</span>
          </Link>
          <nav aria-label="Main" className="hidden gap-1 md:flex">
            {NAV.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className="rounded-lg px-3 py-2 font-medium text-muted-foreground hover:text-foreground aria-[current=page]:bg-primary-soft aria-[current=page]:text-foreground"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto shrink-0">
            {viewer ? (
              <Link
                to="/account"
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 font-medium hover:bg-muted"
              >
                <Avatar name={viewer.username} image={viewer.image} />
                <span className="hidden max-w-40 truncate md:inline">
                  {viewer.username}
                </span>
                <span className="sr-only md:hidden">Your account</span>
              </Link>
            ) : (
              <Button asChild size="sm">
                <Link to="/sign-in">Sign in</Link>
              </Button>
            )}
          </div>
        </div>
      </header>
      <main
        id="content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 md:pb-16"
      >
        {children}
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t-2 border-outline bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {NAV.map(({ to, label, Icon }) => (
          <Link key={to} to={to} className={tab}>
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
        <Link to={viewer ? '/account' : '/sign-in'} className={tab}>
          <CircleUser className="size-5" />
          {viewer ? 'Account' : 'Sign in'}
        </Link>
      </nav>
    </div>
  )
}

export function PageHeader({
  title,
  children,
  intro,
}: {
  title: string
  intro?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="font-hand text-3xl break-words sm:text-4xl">{title}</h1>
        {intro && (
          <div className="mt-1.5 max-w-2xl text-muted-foreground">{intro}</div>
        )}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}
