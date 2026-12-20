/**
 * <header> — Responsive RTL-aware Navigation Header
 * Reads primary nav items from navigation.registry.ts, supports Guest & Authenticated
 * states, Notifications Bell, Role Switcher, Language/Theme Switchers, and Mobile Drawer.
 */
import React, { useMemo, useState } from 'react';
import type { NavigationRegistryEntry } from '../seo/spider/navigation.registry.js';
import {
  isEntryVisibleToRole,
  NAVIGATION_REGISTRY,
} from '../seo/spider/navigation.registry.js';
import { LocaleSwitcher, useLocale } from '../theme/LocaleProvider.js';
import { ThemeSwitcher } from '../theme/ThemeProvider.js';

export interface AppHeaderUser {
  readonly id: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
  readonly activeRole: string;
  readonly availableRoles?: ReadonlyArray<{ readonly key: string; readonly labelAr: string; readonly labelEn: string }>;
}

export interface AppHeaderProps {
  readonly currentPath: string;
  readonly brandName?: string;
  readonly logoSlot?: React.ReactNode;
  readonly navigationRegistry?: ReadonlyArray<NavigationRegistryEntry>;
  readonly user?: AppHeaderUser | null;
  readonly unreadNotificationsCount?: number;
  readonly notificationsSlot?: React.ReactNode;
  readonly showSidebarToggle?: boolean;
  readonly onToggleSidebar?: () => void;
  readonly onNavigate?: (path: string) => void;
  readonly onSwitchRole?: (nextRole: string) => void;
  readonly onOpenNotifications?: () => void;
  readonly onSignOut?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  currentPath,
  brandName,
  logoSlot,
  navigationRegistry = NAVIGATION_REGISTRY,
  user = null,
  unreadNotificationsCount = 0,
  notificationsSlot,
  showSidebarToggle = false,
  onToggleSidebar,
  onNavigate,
  onSwitchRole,
  onOpenNotifications,
  onSignOut,
}) => {
  const { locale, dir, dict } = useLocale();
  const isAr = locale === 'ar';
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const effectiveBrand = brandName ?? dict.brandName;

  const navItems = useMemo(
    () =>
      navigationRegistry
        .filter((entry) => entry.showInHeader)
        .filter((entry) =>
          isEntryVisibleToRole(entry, {
            isAuthenticated: Boolean(user),
            userRole: user?.activeRole ?? null,
          }),
        )
        .sort((a, b) => a.order - b.order),
    [navigationRegistry, user],
  );

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string): void => {
    setDrawerOpen(false);
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  return (
    <header
      dir={dir}
      className="sticky top-0 z-40 w-full border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {showSidebarToggle && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={isAr ? 'فتح القائمة الجانبية' : 'Open sidebar'}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--color-border)] text-sm font-bold text-[var(--color-text)] lg:hidden"
            >
              ☰
            </button>
          )}
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="flex min-w-0 shrink-0 items-center gap-2 text-base font-bold text-[var(--color-text)]"
          >
            {logoSlot}
            <span className="truncate">{effectiveBrand}</span>
          </a>
        </div>

        <nav
          aria-label={isAr ? 'التنقل الرئيسي' : 'Primary navigation'}
          className="hidden items-center gap-1 lg:flex"
        >
          {navItems.map((item) => {
            const active = currentPath === item.path;
            return (
              <a
                key={item.id}
                href={item.path}
                onClick={(e) => handleLinkClick(e, item.path)}
                aria-current={active ? 'page' : undefined}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-[var(--color-primary)] text-white'
                    : 'text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]'
                }`}
              >
                {item.label[locale]}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 sm:flex">
            <LocaleSwitcher className="border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]" />
            <ThemeSwitcher
              locale={locale}
              className="border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]"
            />
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              {notificationsSlot ?? (
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  aria-label={isAr ? 'الإشعارات' : 'Notifications'}
                  className="relative inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
                >
                  <span>{isAr ? 'تنبيهات' : 'Alerts'}</span>
                  {unreadNotificationsCount > 0 && (
                    <span className="ms-1 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                    </span>
                  )}
                </button>
              )}

              {user.availableRoles && user.availableRoles.length > 1 && onSwitchRole && (
                <select
                  aria-label={isAr ? 'تبديل الدور' : 'Switch role'}
                  value={user.activeRole}
                  onChange={(e) => onSwitchRole(e.target.value)}
                  className="hidden min-h-[40px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs text-[var(--color-text)] md:block"
                >
                  {user.availableRoles.map((role) => (
                    <option key={role.key} value={role.key}>
                      {isAr ? role.labelAr : role.labelEn}
                    </option>
                  ))}
                </select>
              )}

              <a
                href="/dashboard"
                onClick={(e) => handleLinkClick(e, '/dashboard')}
                className="hidden min-h-[40px] items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-3 text-xs font-semibold text-[var(--color-text)] md:inline-flex"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.displayName}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-primary)] text-[11px] font-bold text-white">
                    {user.displayName.slice(0, 1)}
                  </span>
                )}
                <span className="max-w-[120px] truncate">{user.displayName}</span>
              </a>

              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="hidden min-h-[40px] rounded-lg border border-[var(--color-border)] px-3 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)] sm:inline-flex sm:items-center"
                >
                  {dict.signOut}
                </button>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <a
                href="/login"
                onClick={(e) => handleLinkClick(e, '/login')}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--color-border)] px-3.5 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
              >
                {dict.signIn}
              </a>
              <a
                href="/register"
                onClick={(e) => handleLinkClick(e, '/register')}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--color-primary)] px-3.5 text-xs font-semibold text-white hover:opacity-90"
              >
                {isAr ? 'إنشاء حساب' : 'Register'}
              </a>
            </div>
          )}

          <button
            type="button"
            aria-expanded={drawerOpen}
            aria-label={isAr ? 'قائمة التنقل للجوال' : 'Toggle navigation menu'}
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--color-border)] text-sm font-bold text-[var(--color-text)] lg:hidden"
          >
            {drawerOpen ? '✕' : '≡'}
          </button>
        </div>
      </div>

      {drawerOpen && (
        <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const active = currentPath === item.path;
              return (
                <a
                  key={item.id}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold ${
                    active
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]'
                  }`}
                >
                  {item.label[locale]}
                </a>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-4">
            <LocaleSwitcher className="border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]" />
            <ThemeSwitcher
              locale={locale}
              className="border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {user ? (
              <>
                <a
                  href="/dashboard"
                  onClick={(e) => handleLinkClick(e, '/dashboard')}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white"
                >
                  {isAr ? 'لوحة التحكم' : 'Dashboard'}
                </a>
                {onSignOut && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onSignOut();
                    }}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-[var(--color-border)] px-4 text-sm font-semibold text-[var(--color-text)]"
                  >
                    {dict.signOut}
                  </button>
                )}
              </>
            ) : (
              <>
                <a
                  href="/login"
                  onClick={(e) => handleLinkClick(e, '/login')}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-[var(--color-border)] px-4 text-sm font-semibold text-[var(--color-text)]"
                >
                  {dict.signIn}
                </a>
                <a
                  href="/register"
                  onClick={(e) => handleLinkClick(e, '/register')}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white"
                >
                  {isAr ? 'إنشاء حساب' : 'Register'}
                </a>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
