import React, { useId } from 'react'
import { cn } from '@/lib/utils'

interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode
}

const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, id, ...props }, ref) => {
    const reactId = useId()
    const inputId = id ?? `checkbox-${reactId}`

    return (
      <label htmlFor={inputId} className="flex items-center gap-2 cursor-pointer select-none text-sm text-slate-700">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className={cn('accent-blue-600', className)}
          {...props}
        />
        {label}
      </label>
    )
  }
)

Checkbox.displayName = 'Checkbox'

export { Checkbox }
