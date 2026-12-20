/**
 * Unified Page Shell Wrapper (AppShell)
 * Wires together AppHead (<head>), AppHeader (<header>), AppBody (<body> + Breadcrumbs +
 * AdSense slots + Spider InternalLinksBlock), optional Sidebar for dashboards, and AppFooter (<footer>).
 */
import React, { useMemo, useState } from 'react';
import type { ConsentDecision } from '../types/session-cookie.types.js';
import type { AdSenseConfig, AdSlotConfig } from '../services/growth/adsense.config.js';
import type { AnalyticsConfig } from '../services/growth/analytics.config.js';
import type { SeoGlobalConfig, SeoPageRule } from '../services/growth/seo.config.js';
import type { JsonLdObject } from '../services/growth/seo-generators.js';
import type { NavigationRegistryEntry } from '../seo/spider/navigation.registry.js';
import {
  isEntryVisibleToRole,
  NAVIGATION_REGISTRY,
} from '../seo/spider/navigation.registry.js';
import { useLocale } from '../theme/LocaleProvider.js';
import type { AppHeadProps } from './AppHead.js';
import { AppHead } from './AppHead.js';
import type { AppHeaderUser } from './AppHeader.js';
import { AppHeader } from './AppHeader.js';
import { AppBody } from './AppBody.js';
import type { SocialLinkItem } from './AppFooter.js';
import { AppFooter } from './AppFooter.js';
import type { NavGraphNode } from './navigation.graph.js';
import { Sidebar } from './Sidebar.js';

export interface AppShellProps {
  readonly children: React.ReactNode;
  readonly currentPath: string;
  readonly variant?: 'public' | 'dashboard' | 'auth';
  readonly brandName?: string;
  readonly brandSummaryAr?: string;
  readonly brandSummaryEn?: string;
  readonly logoSlot?: React.ReactNode;
  readonly systemVersion?: string;
  readonly navigationRegistry?: ReadonlyArray<NavigationRegistryEntry>;
  readonly socialLinks?: ReadonlyArray<SocialLinkItem>;
  readonly seoConfig?: SeoGlobalConfig;
  readonly seoRules?: ReadonlyArray<SeoPageRule>;
  readonly headOverrides?: Omit<AppHeadProps, 'pathname' | 'seoConfig' | 'seoRules' | 'navigationRegistry'>;
  readonly pageTitle?: string;
  readonly pageDescription?: string;
  readonly extraJsonLd?: ReadonlyArray<JsonLdObject>;
  readonly adsenseConfig?: AdSenseConfig;
  readonly adSlots?: ReadonlyArray<AdSlotConfig>;
  readonly analyticsConfig?: AnalyticsConfig;
  readonly consent?: ConsentDecision | null;
  readonly user?: AppHeaderUser | null;
  readonly unreadNotificationsCount?: number;
  readonly notificationsSlot?: React.ReactNode;
  readonly toastRegionSlot?: React.ReactNode;
  readonly cookieBannerSlot?: React.ReactNode;
  readonly showBreadcrumbs?: boolean;
  readonly showInternalLinks?: boolean;
  readonly onNavigate?: (path: string) => void;
  readonly onSwitchRole?: (nextRole: string) => void;
  readonly onOpenNotifications?: () => void;
  readonly onOpenCookiePrefs?: () => void;
  readonly onSignOut?: () => void;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  currentPath,
  variant = 'public',
  brandName,
  brandSummaryAr,
  brandSummaryEn,
  logoSlot,
  systemVersion = 'v1.1.0',
  navigationRegistry = NAVIGATION_REGISTRY,
  socialLinks,
  seoConfig,
  seoRules,
  headOverrides,
  pageTitle,
  pageDescription,
  extraJsonLd,
  adsenseConfig,
  adSlots = [],
  analyticsConfig,
  consent,
  user = null,
  unreadNotificationsCount = 0,
  notificationsSlot,
  toastRegionSlot,
  cookieBannerSlot,
  showBreadcrumbs = true,
  showInternalLinks = variant === 'public',
  onNavigate,
  onSwitchRole,
  onOpenNotifications,
  onOpenCookiePrefs,
  onSignOut,
}) => {
  const { dir } = useLocale();
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState<boolean>(false);
  const showSidebar = variant === 'dashboard';

  const sidebarItems = useMemo<NavGraphNode[]>(() => {
    if (!showSidebar) return [];
    return navigationRegistry
      .filter((entry) => entry.showInSidebar)
      .filter((entry) =>
        isEntryVisibleToRole(entry, {
          isAuthenticated: Boolean(user),
          userRole: user?.activeRole ?? null,
        }),
      )
      .sort((a, b) => a.order - b.order)
      .map((entry) => ({
        id: entry.id,
        path: entry.path,
        parentId: entry.parentId,
        zone: 'DASHBOARD',
        label: entry.label,
        indexable: entry.indexable,
        showInHeader: entry.showInHeader,
        showInSidebar: entry.showInSidebar,
        showInFooter: entry.showInFooter,
      }));
  }, [showSidebar, navigationRegistry, user]);

  return (
    <div
      dir={dir}
      className="flex min-h-screen flex-col overflow-x-hidden bg-[var(--color-bg)] text-[var(--color-text)]"
    >
      <AppHead
        {...headOverrides}
        pathname={currentPath}
        seoConfig={seoConfig}
        seoRules={seoRules}
        navigationRegistry={navigationRegistry}
        title={pageTitle ?? headOverrides?.title}
        description={pageDescription ?? headOverrides?.description}
        extraJsonLd={extraJsonLd ?? headOverrides?.extraJsonLd}
        adsenseConfig={adsenseConfig ?? headOverrides?.adsenseConfig}
        analyticsConfig={analyticsConfig ?? headOverrides?.analyticsConfig}
        userRole={user?.activeRole ?? headOverrides?.userRole ?? null}
        consent={consent ?? headOverrides?.consent}
      />

      <div className="flex flex-1">
        {showSidebar && (
          <Sidebar
            brandName={brandName}
            currentPath={currentPath}
            items={sidebarItems}
            isOpenMobile={sidebarOpenMobile}
            onCloseMobile={() => setSidebarOpenMobile(false)}
            onNavigate={onNavigate}
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader
            currentPath={currentPath}
            brandName={brandName}
            logoSlot={logoSlot}
            navigationRegistry={navigationRegistry}
            user={user}
            unreadNotificationsCount={unreadNotificationsCount}
            notificationsSlot={notificationsSlot}
            showSidebarToggle={showSidebar}
            onToggleSidebar={() => setSidebarOpenMobile(true)}
            onNavigate={onNavigate}
            onSwitchRole={onSwitchRole}
            onOpenNotifications={onOpenNotifications}
            onSignOut={onSignOut}
          />

          <AppBody
            currentPath={currentPath}
            navigationRegistry={navigationRegistry}
            isAuthenticated={Boolean(user)}
            userRole={user?.activeRole ?? null}
            consent={consent}
            adsenseConfig={variant === 'public' ? adsenseConfig : undefined}
            adSlots={variant === 'public' ? adSlots : []}
            showBreadcrumbs={showBreadcrumbs}
            showInternalLinks={showInternalLinks}
            toastRegionSlot={toastRegionSlot}
            cookieBannerSlot={cookieBannerSlot}
            onNavigate={onNavigate}
          >
            {children}
          </AppBody>

          <AppFooter
            currentPath={currentPath}
            brandName={brandName}
            brandSummaryAr={brandSummaryAr}
            brandSummaryEn={brandSummaryEn}
            systemVersion={systemVersion}
            navigationRegistry={navigationRegistry}
            socialLinks={socialLinks}
            adsenseConfig={adsenseConfig}
            adSlots={adSlots}
            userRole={user?.activeRole ?? null}
            consent={consent}
            variant={variant}
            onNavigate={onNavigate}
            onOpenCookiePrefs={onOpenCookiePrefs}
          />
        </div>
      </div>
    </div>
  );
};
