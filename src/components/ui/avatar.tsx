import { cn } from '#/lib/utils'

export function Avatar({
  name,
  image,
  className,
}: {
  name: string
  image: string | null
  className?: string
}) {
  const shape = cn('size-9 shrink-0 rounded-full', className)
  return image ? (
    <img src={image} alt="" className={cn(shape, 'object-cover')} />
  ) : (
    <span
      aria-hidden
      className={cn(
        shape,
        'inline-flex items-center justify-center border-2 border-outline bg-primary-soft text-sm font-bold uppercase',
      )}
    >
      {name.slice(0, 1)}
    </span>
  )
}
