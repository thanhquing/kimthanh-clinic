'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@/hooks/use-language';
import { usePermission } from '@/hooks/use-permission';
import { ROUTES } from '@/lib/constants';
import { PERMISSIONS, type PermissionKey } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const NAV_ICONS = [
  // Dashboard
  (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5a2 2 0 012-2h4a2 2 0 012 2v6H8V5z" />
      </svg>
  ),
  // Patients
  (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
  ),
  // Doctors
  (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
  ),
  // Appointments
  (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
  ),
  // Billing
  (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
      </svg>
  ),
  // Records
  (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
  ),
  // Inventory
  (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
      </svg>
  ),
  // Analytics
  (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
  ),
  // System & Settings
  (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
  ),
  // Check-in (QR code icon)
  (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 4h2m4-4h-2m-2 0h-2m4 4v2m-4 0h-2v-2m2-2h2v2" />
      </svg>
  ),
  // Audit logs (clipboard with checkmark — admin-only nhật ký)
  (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
  ),
];

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  permission: PermissionKey;
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const { t } = useLanguage();
  const { can } = usePermission();

  const NAV: NavItem[] = [
    { label: t('nav.dashboard'), href: ROUTES.DASHBOARD, icon: NAV_ICONS[0], permission: PERMISSIONS.DASHBOARD_VIEW },
    { label: t('nav.checkin'), href: ROUTES.CHECKIN, icon: NAV_ICONS[9], permission: PERMISSIONS.CHECKIN_USE },
    { label: t('nav.consultation'), href: ROUTES.CONSULTATION, icon: NAV_ICONS[2], permission: PERMISSIONS.CONSULTATION_USE },
    { label: t('nav.patients'), href: ROUTES.PATIENTS, icon: NAV_ICONS[1], permission: PERMISSIONS.PATIENTS_VIEW },
    { label: t('nav.doctors'), href: ROUTES.DOCTORS, icon: NAV_ICONS[2], permission: PERMISSIONS.DOCTORS_VIEW },
    { label: t('nav.appointments'), href: ROUTES.APPOINTMENTS, icon: NAV_ICONS[3], permission: PERMISSIONS.APPOINTMENTS_VIEW },
    { label: t('nav.billing'), href: ROUTES.BILLING, icon: NAV_ICONS[4], permission: PERMISSIONS.BILLING_VIEW },
    { label: t('nav.records'), href: ROUTES.RECORDS, icon: NAV_ICONS[5], permission: PERMISSIONS.RECORDS_VIEW },
    { label: t('nav.inventory'), href: ROUTES.INVENTORY, icon: NAV_ICONS[6], permission: PERMISSIONS.INVENTORY_VIEW },
    { label: t('nav.analytics'), href: ROUTES.ANALYTICS, icon: NAV_ICONS[7], permission: PERMISSIONS.ANALYTICS_VIEW },
    { label: t('nav.auditLogs'), href: ROUTES.AUDIT_LOGS, icon: NAV_ICONS[10], permission: PERMISSIONS.AUDIT_VIEW },
    { label: t('nav.settings'), href: ROUTES.SETTINGS, icon: NAV_ICONS[8], permission: PERMISSIONS.SETTINGS_VIEW_CLINIC },
  ].filter((item) => can(item.permission));

  return (
    <aside className={cn(
      'h-screen bg-white border-r border-gray-200 transition-all duration-300 ease-out flex flex-col',
      collapsed ? 'w-20' : 'w-72'
    )}>
      {/* Header Section with Logo */}
      <div className="h-20 flex items-center gap-2 pl-4 pr-2 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
        {!collapsed && (
          <Link href={ROUTES.DASHBOARD} className="flex items-center gap-3 min-w-0 flex-1 group">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-md shrink-0 text-white font-extrabold text-lg group-hover:bg-blue-700 transition-colors">
              K
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-base font-bold text-gray-900 truncate leading-tight">Kimthanh Clinic</h1>
              <p className="text-xs text-gray-500 truncate">Phòng khám đa khoa</p>
            </div>
          </Link>
        )}
        <Button
          aria-label="Toggle sidebar"
          variant="ghost"
          size="sm"
          className="px-2 hover:bg-gray-100 rounded-lg transition-colors shrink-0"
          onClick={() => setCollapsed(!collapsed)}
        >
          <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={collapsed ? "M13 5l7 7-7 7M5 5l7 7-7 7" : "M11 19l-7-7 7-7M19 19l-7-7 7-7"} />
          </svg>
        </Button>
      </div>

      {/* Navigation Section */}
      <nav className="flex-1 p-4 space-y-2">
        <div className="mb-6">
          <h2 className={cn(
            "text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3",
            collapsed ? "text-center" : "px-3"
          )}>
            {collapsed ? t('nav.menu') : t('nav.mainNav')}
          </h2>
        </div>
        
        {NAV.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2',
                active 
                  ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/25' 
                  : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
              )}
            >
              <div className={cn(
                "flex-shrink-0",
                active ? "text-white" : "text-gray-500"
              )}>
                {item.icon}
              </div>
              {!collapsed && (
                <span className="truncate font-medium">{item.label}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer — version / build info (user menu lives in Header) */}
      {!collapsed && (
        <div className="border-t border-gray-200 px-4 py-3">
          <p className="text-[11px] text-gray-400 text-center">© Kimthanh Clinic</p>
        </div>
      )}
    </aside>
  );
} 