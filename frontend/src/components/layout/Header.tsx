'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { useLanguage } from '@/hooks/use-language';
import { Button } from '@/components/ui/button';
import { NotificationSystem, Notification } from '@/components/ui/NotificationSystem';
import { ROUTES } from '@/lib/constants';
import { cn } from '@/lib/utils';

interface Crumb { label: string; href?: string; }

interface HeaderProps {
  title?: string;
  subtitle?: string;
  breadcrumbs?: Crumb[];
  actions?: React.ReactNode;
}

export function Header({ title, subtitle, breadcrumbs = [], actions }: HeaderProps) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleNotificationClick = (_notification: Notification) => {
    // No-op until a real notifications backend exists (see TASK-AS-015).
  };

  const handleMarkAsRead = (id: string) => {
    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, read: true } : n)
    );
  };

  const handleDismiss = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-xl border-b border-gray-200 shadow-sm">
      <div className="h-16 flex items-center justify-between px-8">
        <div className="min-w-0 flex-1">
          {breadcrumbs.length > 0 && (
            <nav className="flex items-center gap-2 text-sm text-gray-500 mb-1">
              {breadcrumbs.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  {i > 0 && (
                    <svg className="w-4 h-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  )}
                  <span className={cn(
                    'truncate font-medium',
                    i === breadcrumbs.length - 1 ? 'text-gray-900' : 'text-gray-500 hover:text-gray-700'
                  )}>
                    {c.label}
                  </span>
                </div>
              ))}
            </nav>
          )}
          {title && (
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight truncate">{title}</h1>
          )}
          {subtitle && (
            <p className="text-sm text-gray-600 truncate mt-1">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-4">
          {actions}
          
          {/* Notification System */}
          <NotificationSystem
            notifications={notifications}
            onNotificationClick={handleNotificationClick}
            onMarkAsRead={handleMarkAsRead}
            onDismiss={handleDismiss}
          />

          {/* Language Switcher */}
          <div className="flex items-center bg-gray-100 rounded-lg p-0.5">
            <button
              onClick={() => setLanguage('vi')}
              className={cn(
                'flex items-center justify-center w-8 h-8 rounded-md transition-colors text-lg',
                language === 'vi'
                  ? 'bg-white shadow-sm'
                  : 'opacity-50 hover:opacity-100'
              )}
              title="Tiếng Việt"
              aria-label="Chuyển sang Tiếng Việt"
            >
              🇻🇳
            </button>
            <button
              onClick={() => setLanguage('en')}
              className={cn(
                'flex items-center justify-center w-8 h-8 rounded-md transition-colors text-lg',
                language === 'en'
                  ? 'bg-white shadow-sm'
                  : 'opacity-50 hover:opacity-100'
              )}
              title="English"
              aria-label="Switch to English"
            >
              🇺🇸
            </button>
          </div>

          {/* User Menu */}
          {user && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                className="flex items-center gap-2 pl-1.5 pr-2 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                onClick={() => setOpen(!open)}
              >
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-sm">
                  {user.username?.charAt(0).toUpperCase()}
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-sm font-semibold text-gray-900 leading-tight">{user.username}</p>
                  <p className="text-xs text-gray-500 capitalize leading-tight">{user.role}</p>
                </div>
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Dropdown Menu */}
              {open && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg ring-1 ring-black/5 overflow-hidden z-50 animate-scale-in">
                  <div className="px-4 py-3 bg-gray-50">
                    <p className="text-sm font-semibold text-gray-900 truncate">{user.username}</p>
                    <p className="text-xs text-gray-500 capitalize truncate">{user.role}</p>
                  </div>
                  <div className="py-1.5">
                    <button
                      type="button"
                      className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                      onClick={() => { setOpen(false); router.push(ROUTES.SETTINGS_PROFILE); }}
                    >
                      <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      {t('header.profile')}
                    </button>
                    <button
                      type="button"
                      className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                      onClick={() => { setOpen(false); router.push(ROUTES.SETTINGS_CLINIC); }}
                    >
                      <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      {t('header.settings')}
                    </button>
                  </div>
                  <div className="border-t border-gray-100 py-1.5">
                    <button
                      type="button"
                      className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                      onClick={() => { setOpen(false); logout(); }}
                    >
                      <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                      </svg>
                      {t('header.signOut')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
} 