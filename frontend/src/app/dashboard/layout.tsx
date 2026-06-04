'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/hooks/use-auth';
import { useLanguage } from '@/hooks/use-language';
import { canViewRoute, isPlatformOwner } from '@/lib/permissions';
import { ROUTES } from '@/lib/constants';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Single useAuth instance: gate auth AND derive route permission from the same
  // `user`, so we never show NoAccess while a second instance is still loading.
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace(ROUTES.LOGIN);
    } else if (isPlatformOwner(user)) {
      // Platform owner has no clinic dashboard — send them to their area (OWNER-01).
      router.replace(ROUTES.OWNER);
    }
  }, [isAuthenticated, isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <LoadingSpinner size="lg" />
          <p className="text-muted-foreground">Loading Kimthanh Clinic...</p>
        </div>
      </div>
    );
  }

  // Not authenticated, or owner being redirected to /owner — render nothing.
  if (!isAuthenticated || isPlatformOwner(user)) {
    return null;
  }

  // RBAC-FE-02: block pages the user lacks permission for (incl. direct URL access).
  const allowed = canViewRoute(user, pathname);

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <Header />

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-6">
            {allowed ? children : <NoAccess />}
          </div>
        </main>
      </div>
    </div>
  );
}

function NoAccess() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-4">
      <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center">
        <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
      </div>
      <div>
        <h2 className="text-lg font-semibold text-gray-900">{t('noAccess.title')}</h2>
        <p className="text-sm text-gray-500 mt-1">{t('noAccess.description')}</p>
      </div>
      <Link
        href={ROUTES.DASHBOARD}
        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
      >
        {t('noAccess.backHome')}
      </Link>
    </div>
  );
}
