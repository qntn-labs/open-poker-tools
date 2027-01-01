import { useId } from 'react'
import type * as React from 'react'
import { cn } from '#/lib/utils'

export const inputClass =
  'h-11 w-full min-w-0 rounded-[10px] border border-outline bg-card px-3 text-base placeholder:text-muted-foreground aria-invalid:border-danger disabled:opacity-60'

type Common = { label: string; hint?: string; error?: string }

function useFieldIds({ hint, error }: Pick<Common, 'hint' | 'error'>) {
  const id = useId()
  return {
    id,
    control: {
      id,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error || hint ? `${id}-note` : undefined,
    },
  }
}

function FieldFrame({
  id,
  label,
  hint,
  error,
  className,
  children,
}: Common & { id: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p
          id={`${id}-note`}
          className={cn(
            'text-sm',
            error ? 'font-medium text-danger' : 'text-muted-foreground',
          )}
        >
          {error || hint}
        </p>
      )}
    </div>
  )
}

export function TextField({
  label,
  hint,
  error,
  className,
  prefix,
  ...props
}: Common &
  Omit<React.ComponentProps<'input'>, 'prefix'> & { prefix?: string }) {
  const { id, control } = useFieldIds({ hint, error })
  return (
    <FieldFrame {...{ id, label, hint, error, className }}>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">
            {prefix}
          </span>
        )}
        <input
          {...control}
          {...props}
          className={cn(inputClass, prefix && 'pl-9')}
        />
      </div>
    </FieldFrame>
  )
}

export function TextAreaField({
  label,
  hint,
  error,
  className,
  ...props
}: Common & React.ComponentProps<'textarea'>) {
  const { id, control } = useFieldIds({ hint, error })
  return (
    <FieldFrame {...{ id, label, hint, error, className }}>
      <textarea
        rows={4}
        {...control}
        {...props}
        className={cn(inputClass, 'h-auto py-2')}
      />
    </FieldFrame>
  )
}

export function SelectField({
  label,
  hint,
  error,
  className,
  children,
  ...props
}: Common & React.ComponentProps<'select'>) {
  const { id, control } = useFieldIds({ hint, error })
  return (
    <FieldFrame {...{ id, label, hint, error, className }}>
      <select {...control} {...props} className={inputClass}>
        {children}
      </select>
    </FieldFrame>
  )
}
