import { cva } from 'class-variance-authority'

export const buttonVariants = cva(
  "drawn inline-flex shrink-0 items-center justify-center gap-2 font-semibold whitespace-nowrap transition-[background-color,color,transform] active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.15em]",
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground hover:bg-primary/90 dark:border-primary',
        outline: 'bg-card hover:bg-muted',
        live: 'bg-live text-live-foreground hover:bg-live/85 dark:border-live',
        danger:
          'bg-danger text-danger-foreground hover:bg-danger/90 dark:border-danger',
        ghost: 'border-transparent hover:bg-muted',
      },
      size: {
        sm: 'h-9 px-3 text-sm',
        md: 'h-11 px-4 text-base',
        lg: 'h-14 px-6 text-lg',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)
