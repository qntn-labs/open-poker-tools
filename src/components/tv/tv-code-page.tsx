import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { TextField } from '#/components/ui/field'

export function TvCodePage() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  return (
    <form
      className="mx-auto grid max-w-md gap-5 py-10"
      onSubmit={(event) => {
        event.preventDefault()
        void navigate({ to: '/tv/$code', params: { code: code.trim() } })
      }}
    >
      <h1 className="font-title text-3xl">Put the clock on a TV</h1>
      <p className="text-muted-foreground">
        Open this page on the TV and type the screen code. The organizer finds
        it at the top of the run screen.
      </p>
      <TextField
        label="Screen code"
        value={code}
        maxLength={8}
        autoComplete="off"
        className="[&_input]:text-2xl [&_input]:font-bold [&_input]:tracking-widest [&_input]:uppercase"
        onChange={(event) => setCode(event.target.value)}
      />
      <Button type="submit" size="lg" disabled={code.trim().length < 8}>
        Show the clock
      </Button>
    </form>
  )
}
