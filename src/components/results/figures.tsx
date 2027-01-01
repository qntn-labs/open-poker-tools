/** A few numbers that sum someone up. */
export function Figures({ rows }: { rows: Array<[string, string | number]> }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-rule py-4 sm:grid-cols-4">
      {rows.map(([term, value]) => (
        <div key={term}>
          <dt className="text-sm text-muted-foreground">{term}</dt>
          <dd className="font-title text-2xl">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
