'use client'

import { Turnstile } from '@marsidev/react-turnstile'
import { cn } from '@/lib/utils'

// Cloudflare test site keys:
//   Always pass:  1x00000000000000000000AA
//   Always fail:  2x00000000000000000000AB
//   Always block: 3x00000000000000000000FF
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '1x00000000000000000000AA'

interface TurnstileWidgetProps {
  onSuccess: (token: string) => void
  onExpire?: () => void
  onError?: () => void
  className?: string
}

export function TurnstileWidget({ onSuccess, onExpire, onError, className }: TurnstileWidgetProps) {
  return (
    <div className={cn('flex justify-center', className)}>
      <Turnstile
        siteKey={SITE_KEY}
        onSuccess={onSuccess}
        onExpire={onExpire}
        onError={onError}
        options={{ theme: 'light', size: 'normal' }}
      />
    </div>
  )
}
