import { Link, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { z } from 'zod'
import { Button } from '#/components/ui/button'
import { TextField } from '#/components/ui/field'
import { authClient } from '#/lib/auth/client'
import { passwordSchema, signInSchema, signUpSchema } from '#/lib/auth/schemas'

type AuthResult = { error: { message?: string; status: number } | null }

function AuthPage({
  title,
  intro,
  children,
}: {
  title: string
  intro?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="mx-auto max-w-md py-4 sm:py-10">
      <h1 className="font-hand text-3xl">{title}</h1>
      {intro && <p className="mt-2 text-muted-foreground">{intro}</p>}
      <div className="drawn mt-6 bg-card p-5 sm:p-6">{children}</div>
    </div>
  )
}

/** Checks the fields against a schema, then calls Better Auth. */
function useAuthForm<T extends z.ZodType>(
  schema: T,
  send: (values: z.output<T>) => Promise<AuthResult>,
  onDone: () => unknown,
) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const parsed = schema.safeParse(values)
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues
            .toReversed()
            .map((issue) => [issue.path.join('.'), issue.message]),
        ),
      )
      return
    }
    setErrors({})
    setPending(true)
    try {
      const { error } = await send(parsed.data)
      if (error) {
        setErrors({
          form:
            error.status === 429
              ? 'Too many attempts. Wait a minute and try again.'
              : (error.message ?? 'That did not work. Please try again.'),
        })
      } else await onDone()
    } catch {
      setErrors({ form: 'No connection. Check your internet and try again.' })
    } finally {
      setPending(false)
    }
  }
  return { errors, pending, onSubmit }
}

function FormError({ message }: { message?: string }) {
  return (
    <p role="alert" className="font-medium text-danger empty:hidden">
      {message}
    </p>
  )
}

function useSignedIn(redirect?: string) {
  const router = useRouter()
  return async () => {
    await router.invalidate()
    await router.navigate({ href: redirect ?? '/' })
  }
}

export function SignInPage({ redirect }: { redirect?: string }) {
  const { errors, pending, onSubmit } = useAuthForm(
    signInSchema,
    ({ login, password }) =>
      login.includes('@')
        ? authClient.signIn.email({ email: login, password })
        : authClient.signIn.username({ username: login, password }),
    useSignedIn(redirect),
  )
  return (
    <AuthPage
      title="Sign in"
      intro={
        <>
          New here?{' '}
          <Link
            to="/sign-up"
            search={{ redirect }}
            className="font-semibold text-primary underline underline-offset-4"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <TextField
          name="login"
          label="Email or username"
          autoComplete="username"
          autoCapitalize="none"
          error={errors.login}
        />
        <TextField
          name="password"
          type="password"
          label="Password"
          autoComplete="current-password"
          error={errors.password}
        />
        <FormError message={errors.form} />
        <Button type="submit" size="lg" disabled={pending}>
          Sign in
        </Button>
        <Link
          to="/forgot-password"
          className="justify-self-center text-sm text-muted-foreground underline underline-offset-4"
        >
          Forgot your password?
        </Link>
      </form>
    </AuthPage>
  )
}

export function SignUpPage({ redirect }: { redirect?: string }) {
  const { errors, pending, onSubmit } = useAuthForm(
    signUpSchema,
    ({ username, email, password }) =>
      authClient.signUp.email({ name: username, username, email, password }),
    useSignedIn(redirect),
  )
  return (
    <AuthPage
      title="Create an account"
      intro={
        <>
          Already have one?{' '}
          <Link
            to="/sign-in"
            search={{ redirect }}
            className="font-semibold text-primary underline underline-offset-4"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <TextField
          name="username"
          label="Username"
          hint="The name other players see."
          autoComplete="username"
          autoCapitalize="none"
          error={errors.username}
        />
        <TextField
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          error={errors.email}
        />
        <TextField
          name="password"
          type="password"
          label="Password"
          hint="At least 8 characters."
          autoComplete="new-password"
          error={errors.password}
        />
        <FormError message={errors.form} />
        <Button type="submit" size="lg" disabled={pending}>
          Create account
        </Button>
      </form>
    </AuthPage>
  )
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const { errors, pending, onSubmit } = useAuthForm(
    signUpSchema.pick({ email: true }),
    ({ email }) =>
      authClient.requestPasswordReset({
        email,
        redirectTo: '/reset-password',
      }),
    () => setSent(true),
  )
  return (
    <AuthPage title="Reset your password">
      {sent ? (
        <output className="block">
          If an account uses this address, a link to choose a new password is on
          its way. It works for one hour.
        </output>
      ) : (
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <TextField
            name="email"
            type="email"
            label="Email"
            autoComplete="email"
            error={errors.email}
          />
          <FormError message={errors.form} />
          <Button type="submit" size="lg" disabled={pending}>
            Send me a link
          </Button>
        </form>
      )}
    </AuthPage>
  )
}

export function ResetPasswordPage({ token }: { token?: string }) {
  const router = useRouter()
  const { errors, pending, onSubmit } = useAuthForm(
    signUpSchema.pick({ password: true }).extend({ password: passwordSchema }),
    ({ password }) =>
      authClient.resetPassword({ newPassword: password, token }),
    () => router.navigate({ to: '/sign-in' }),
  )
  if (!token) {
    return (
      <AuthPage title="This link no longer works">
        <div className="grid gap-4">
          <p>Reset links work once, for one hour.</p>
          <Button asChild>
            <Link to="/forgot-password">Send a new link</Link>
          </Button>
        </div>
      </AuthPage>
    )
  }
  return (
    <AuthPage title="Choose a new password">
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <TextField
          name="password"
          type="password"
          label="New password"
          hint="At least 8 characters."
          autoComplete="new-password"
          error={errors.password}
        />
        <FormError message={errors.form} />
        <Button type="submit" size="lg" disabled={pending}>
          Save password
        </Button>
      </form>
    </AuthPage>
  )
}
