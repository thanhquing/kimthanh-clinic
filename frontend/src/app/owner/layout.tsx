'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/hooks/use-auth';
import { isPlatformOwner, canViewRoute } from '@/lib/permissions';
import { ROUTES } from '@/lib/constants';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { cn } from '@/lib/utils';

// OWNER-01 — platform-owner area shell. Clinic roles are redirected to /dashboard;
// the real clinic-registry / billing nav lands with OWNER-02+.
const OWNER_NAV = [
  { label: 'Tổng quan', href: '/owner' },
  { label: 'Phòng khám', href: '/owner/clinics' },
  { label: 'Gói & Đăng ký', href: '/owner/subscriptions' },
  { label: 'Thanh toán', href: '/owner/billing' },
  { label: 'Nhật ký', href: '/owner/audit-logs' },
];

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace(ROUTES.LOGIN);
    } else if (!isPlatformOwner(user)) {
      // Clinic roles cannot access /owner — send them to the clinic dashboard.
      router.replace(ROUTES.DASHBOARD);
    }
  }, [isAuthenticated, isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated || !isPlatformOwner(user)) {
    return null;
  }

  return (
    <div className="flex h-screen bg-slate-50">
      <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col">
        <div className="h-16 flex items-center gap-2 px-5 border-b border-slate-800">
          <div className="w-9 h-9 rounded-lg bg-indigo-500 grid place-items-center font-extrabold">K</div>
          <div className="min-w-0">
            <p className="text-sm font-bold leading-tight truncate">KimThanh</p>
            <p className="text-[11px] text-slate-400 leading-tight">Platform Owner</p>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {OWNER_NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'block rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-800 px-5 py-3 text-[11px] text-slate-500">
          {user?.username}
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto">
        <div className="p-6">
          {/* Per-sub-route owner permission gate (forward-proof for granular owner roles). */}
          {canViewRoute(user, pathname) ? children : (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-3">
              <h2 className="text-lg font-semibold text-slate-900">Không có quyền truy cập</h2>
              <p className="text-sm text-slate-500">Bạn không có quyền xem mục này.</p>
              <Link href={ROUTES.OWNER} className="text-sm font-medium text-indigo-600 hover:underline">
                Về Owner Dashboard
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
