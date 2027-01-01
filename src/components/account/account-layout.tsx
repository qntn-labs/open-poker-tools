import { Link, Outlet } from '@tanstack/react-router'
import { useViewer } from '#/components/layout/app-shell'

const TABS = [
  { to: '/account', label: 'Profile' },
  { to: '/account/places', label: 'Places' },
  { to: '/account/structures', label: 'Blind structures' },
] as const

export function AccountLayout() {
  const viewer = useViewer()
  return (
    <>
      <h1 className="font-title mb-4 text-3xl sm:text-4xl">Your account</h1>
      <nav
        aria-label="Account"
        className="mb-7 flex gap-1 overflow-x-auto border-b-2 border-rule"
      >
        {TABS.map(({ to, label }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: true }}
            className="border-b-3 border-transparent px-3 py-2 font-medium whitespace-nowrap text-muted-foreground -outline-offset-4 aria-[current=page]:border-primary aria-[current=page]:text-foreground"
          >
            {label}
          </Link>
        ))}
        <Link
          to="/results"
          className="px-3 py-2 font-medium whitespace-nowrap text-muted-foreground -outline-offset-4"
        >
          Results
        </Link>
        {viewer?.isAdmin && (
          <Link
            to="/admin/users"
            className="px-3 py-2 font-medium whitespace-nowrap text-muted-foreground -outline-offset-4"
          >
            All accounts
          </Link>
        )}
      </nav>
      <Outlet />
    </>
  )
}
