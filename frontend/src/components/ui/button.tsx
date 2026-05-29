import React from 'react';
import { cn } from '@/lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'destructive';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading = false, icon, iconPosition = 'left', children, disabled, ...props }, ref) => {
    const base = 'inline-flex items-center justify-center rounded-lg font-semibold cursor-pointer border transition-colors duration-150 select-none whitespace-nowrap';

    const variants: Record<string, string> = {
      primary:     'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white border-blue-600',
      secondary:   'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200',
      ghost:       'bg-transparent hover:bg-slate-100 text-slate-600 border-slate-300',
      outline:     'bg-transparent hover:bg-slate-50 text-slate-800 border-slate-300 hover:border-slate-400',
      destructive: 'bg-red-600 hover:bg-red-700 text-white border-red-600',
    };

    const sizes: Record<string, string> = {
      sm: 'px-3 py-1.5 text-sm gap-1.5',
      md: 'px-4 py-2 text-sm gap-2',
      lg: 'px-5 py-3 text-base gap-2',
    };

    return (
      <button
        ref={ref}
        className={cn(
          base,
          variants[variant],
          sizes[size],
          (loading || disabled) && 'opacity-60 cursor-not-allowed',
          className,
        )}
        disabled={disabled || loading}
        {...props}
      >
        {loading && (
          <svg className="animate-spin h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
        )}

        {!loading && icon && iconPosition === 'left' && <span className="shrink-0">{icon}</span>}
        {children}
        {!loading && icon && iconPosition === 'right' && <span className="shrink-0">{icon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';

export { Button };
