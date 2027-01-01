import { cva } from 'class-variance-authority'

export const buttonVariants = cva(
  "inline-flex rounded-[10px] border shrink-0 items-center justify-center gap-2 font-semibold whitespace-nowrap transition-[background-color,color,transform] active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.15em]",
  {
    variants: {
      variant: {
        primary:
          'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
        outline:
          'border-rule bg-card hover:bg-muted aria-pressed:border-primary aria-pressed:text-primary',
        danger:
          'border-danger-soft bg-danger-soft text-danger hover:border-danger',
        ghost: 'border-transparent hover:bg-muted',
      },
      size: {
        sm: 'h-9 px-3 text-sm',
        md: 'h-11 px-4 text-base',
        lg: 'h-12 px-6 text-base',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)
