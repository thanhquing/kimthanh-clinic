import React from 'react'
import { cn } from '@/lib/utils'

interface TextButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'blue' | 'slate' | 'red'
}

const TextButton = React.forwardRef<HTMLButtonElement, TextButtonProps>(
  ({ className, variant = 'blue', children, ...props }, ref) => {
    const variants = {
      blue:  'text-blue-600 hover:underline',
      slate: 'text-slate-600 hover:underline',
      red:   'text-red-600 hover:underline',
    }

    return (
      <button
        ref={ref}
        type="button"
        className={cn('text-sm font-medium', variants[variant], className)}
        {...props}
      >
        {children}
      </button>
    )
  }
)

TextButton.displayName = 'TextButton'

export { TextButton }
