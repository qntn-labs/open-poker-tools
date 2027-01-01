import { createRootRoute } from '@tanstack/react-router'
import { ErrorBoundary, NotFound } from '#/components/app/error-boundary'
import { RootDocument } from '#/components/app/root-document'
import { getViewer } from '#/lib/auth/viewer.functions'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
  // Read once and kept until signing in or out invalidates it.
  loader: () => getViewer(),
  staleTime: Number.POSITIVE_INFINITY,
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      { title: 'Open Poker Tools' },
      {
        name: 'description',
        content:
          'Run a home poker tournament: registration, blinds clock, knockouts and payouts, plus an equity calculator.',
      },
      {
        name: 'theme-color',
        content: '#ffffff',
        media: '(prefers-color-scheme: light)',
      },
      {
        name: 'theme-color',
        content: '#0e0f12',
        media: '(prefers-color-scheme: dark)',
      },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/png', href: '/favicon.png' },
      { rel: 'apple-touch-icon', href: '/icon-192.png' },
      { rel: 'manifest', href: '/manifest.webmanifest' },
    ],
  }),
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
  errorComponent: ErrorBoundary,
})
