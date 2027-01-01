import { HeadContent, Scripts } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Toaster } from 'sileo'

// Runs before the first paint, so a dark page never flashes white.
const THEME_SCRIPT = `(function(){try{var m=localStorage.getItem('theme');var d=m==='dark'||(m!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch(e){}})()`

export function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script>{THEME_SCRIPT}</script>
        <HeadContent />
      </head>
      <body>
        {children}
        <Toaster position="top-center" theme="system" />
        <Scripts />
      </body>
    </html>
  )
}
