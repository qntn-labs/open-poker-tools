import type { ReactNode } from 'react'

export function Section({
  title,
  aside,
  children,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section>
      <div className="mb-2.5 flex items-baseline justify-between gap-4">
        <h2 className="font-hand text-xl">{title}</h2>
        {aside && <div className="text-muted-foreground">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-rule px-5 py-8 text-center text-muted-foreground">
      {children}
    </div>
  )
}
