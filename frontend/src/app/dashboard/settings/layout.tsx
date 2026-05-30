'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { User, Building2, Users, Tag, Bell } from 'lucide-react'
import { cn } from '@/lib/utils'

const NAV = [
  { key: 'profile', label: 'Profile & mật khẩu', href: '/dashboard/settings/profile', icon: User },
  { key: 'clinic', label: 'Phòng khám', href: '/dashboard/settings/clinic', icon: Building2 },
  { key: 'users', label: 'Người dùng (Admin)', href: '/dashboard/settings/users', icon: Users },
  { key: 'services', label: 'Dịch vụ & giá', href: '/dashboard/settings/services', icon: Tag },
  { key: 'notifications', label: 'Thông báo SMS/Zalo', href: '/dashboard/settings/notifications', icon: Bell },
]

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="p-6">
      <div className="flex gap-6 max-w-[1200px]">
        <aside className="w-56 shrink-0">
          <nav className="space-y-1 sticky top-20">
            {NAV.map((item) => {
              const active = pathname.startsWith(item.href)
              const Icon = item.icon
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={cn(
                    'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
                    active
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50',
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              )
            })}
          </nav>
        </aside>
        <div className="flex-1 min-w-0 space-y-5">{children}</div>
      </div>
    </div>
  )
}
