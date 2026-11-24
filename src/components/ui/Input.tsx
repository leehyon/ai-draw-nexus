import * as React from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-10 w-full border border-border bg-surface px-3 py-2 text-sm',
          'placeholder:text-muted',
          // Focus is signalled with a border colour change rather than an
          // outline: browsers match :focus-visible on text fields for plain
          // mouse clicks, so an outline would frame the field on every click.
          'focus:border-accent focus:outline-none focus-visible:outline-none',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = 'Input'

export { Input }
