import { Link, getRouteApi, useLocation } from '@tanstack/react-router'
import {
  CircleUser,
  House,
  UsersRound,
  Percent,
  Spade,
  Trophy,
  Tv,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '#/components/ui/button'
import { Avatar } from '#/components/ui/avatar'

const rootApi = getRouteApi('__root__')

/** The signed-in person, or null. */
export function useViewer() {
  return rootApi.useLoaderData()
}

const MEMBER_NAV = [
  { to: '/', label: 'Home', Icon: House },
  { to: '/tournaments', label: 'Games', Icon: Trophy },
  { to: '/clubs', label: 'Clubs', Icon: UsersRound },
  { to: '/hands', label: 'Hands', Icon: Spade },
] as const
/** What works without an account. */
const VISITOR_NAV = [
  { to: '/', label: 'Home', Icon: House },
  { to: '/equity', label: 'Equity', Icon: Percent },
  { to: '/tv', label: 'TV clock', Icon: Tv },
] as const

const tab =
  'flex flex-1 flex-col items-center gap-1 py-2 text-[0.8125rem] font-medium text-muted-foreground aria-[current=page]:text-primary'

export function AppShell({ children }: { children: ReactNode }) {
  const viewer = useViewer()
  const nav = viewer ? MEMBER_NAV : VISITOR_NAV
  const onEquity = useLocation({
    select: ({ pathname }) => pathname === '/equity',
  })
  const current = (to: string) =>
    onEquity && to === '/hands' ? { 'aria-current': 'page' as const } : {}
  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <header className="bg-background md:border-b md:border-rule">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <span className="truncate font-semibold">Open Poker Tools</span>
          </Link>
          <nav aria-label="Main" className="hidden gap-1 md:flex">
            {nav.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: to === '/' }}
                {...current(to)}
                className="rounded-lg px-3 py-2 font-medium text-muted-foreground hover:text-foreground aria-[current=page]:text-primary"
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
        className="mx-auto w-full max-w-6xl flex-1 px-5 pt-4 pb-28 md:pt-8 md:pb-16"
      >
        {children}
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-rule bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {nav.map(({ to, label, Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === '/' }}
            {...current(to)}
            className={tab}
          >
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

/** The two card tools share a place in the navigation. */
export function CardTools() {
  const viewer = useViewer()
  if (!viewer) return null
  const link =
    'flex-1 rounded-[8px] px-4 py-2 text-center font-medium text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground'
  return (
    <nav
      aria-label="Hands"
      className="mb-6 flex max-w-sm rounded-[10px] bg-muted p-1"
    >
      <Link to="/hands" className={link}>
        Your hands
      </Link>
      <Link to="/equity" className={link}>
        Equity
      </Link>
    </nav>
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
        <h1 className="font-title text-3xl break-words">{title}</h1>
        {intro && (
          <div className="mt-1.5 max-w-2xl text-muted-foreground">{intro}</div>
        )}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}
