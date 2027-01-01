import { Link, useRouter } from '@tanstack/react-router'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useViewer } from '#/components/layout/app-shell'
import { PlayingCard } from '#/components/poker/playing-card'
import { Button } from '#/components/ui/button'
import { errorMessage } from '#/lib/errors'

const RETRY_MS = 5000
const TWO_OF_CLUBS = 39
const SEVEN_OF_DIAMONDS = 31

function Message({
  title,
  text,
  children,
}: {
  title: string
  text: string
  children: React.ReactNode
}) {
  return (
    <main className="mx-auto grid max-w-md justify-items-center gap-5 px-5 py-16 text-center">
      <div className="flex justify-center">
        <PlayingCard card={SEVEN_OF_DIAMONDS} className="w-20 -rotate-6" />
        <PlayingCard card={TWO_OF_CLUBS} className="-ml-6 w-20 rotate-6" />
      </div>
      <h1 className="font-title text-3xl">{title}</h1>
      <p className="text-muted-foreground">{text}</p>
      <div className="flex flex-wrap justify-center gap-2">{children}</div>
    </main>
  )
}

export function ErrorBoundary({ error }: ErrorComponentProps) {
  const router = useRouter()
  // Nobody is next to a TV to tap the button once the server is back.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void router.invalidate()
    }, RETRY_MS)
    return () => clearInterval(timer)
  }, [router])
  return (
    <Message title="That did not work" text={errorMessage(error)}>
      <Button onClick={() => void router.invalidate()}>Try again</Button>
      <Button asChild variant="outline">
        <Link to="/">Go home</Link>
      </Button>
    </Message>
  )
}

export function NotFound() {
  const viewer = useViewer()
  return (
    <Message
      title="Nothing here"
      text={
        viewer
          ? `The link may be wrong, or the page may be private. You are signed in as ${viewer.username}: ask the organizer to invite that name.`
          : 'The link may be wrong, or the page may be private. If someone invited you, sign in with the account they invited.'
      }
    >
      <Button asChild>
        <Link to="/">Go home</Link>
      </Button>
      {!viewer && (
        <Button asChild variant="outline">
          <Link to="/sign-in">Sign in</Link>
        </Button>
      )}
    </Message>
  )
}
