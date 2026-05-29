import Link from 'next/link'
import { cn } from '@/lib/utils'

interface KimThanhLogoProps {
  href?: string
  className?: string
  id?: string
  /** Show the "KimThanh" text label next to the mark */
  showLabel?: boolean
}

export function KimThanhLogo({ href = '/', className, id, showLabel = true }: KimThanhLogoProps) {
  const content = (
    <>
      <div className="w-8 h-8 rounded-lg bg-blue-600 text-white grid place-items-center font-bold text-sm shrink-0">
        K
      </div>
      {showLabel && <span className="font-bold text-sm text-slate-900">KimThanh</span>}
    </>
  )

  return (
    <Link href={href} id={id} className={cn('flex items-center gap-2', className)}>
      {content}
    </Link>
  )
}
