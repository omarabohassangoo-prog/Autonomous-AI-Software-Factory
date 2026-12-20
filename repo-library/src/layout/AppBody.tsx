/**
 * <body> — Structured Content Shell
 * Semantic <main> container with accessible skip-to-content link,
 * hierarchical Breadcrumbs, AdSense zone slots, responsive content grid,
 * contextual Spider InternalLinksBlock, toast region, and Cookie Banner slot.
 */
import React, { useMemo } from 'react';
import type { ConsentDecision } from '../types/session-cookie.types.js';
import type { AdSenseConfig, AdSlotConfig } from '../services/growth/adsense.config.js';
import { AdSlot } from '../services/growth/AdSlot.js';
import type { NavigationRegistryEntry } from '../seo/spider/navigation.registry.js';
import { NAVIGATION_REGISTRY } from '../seo/spider/navigation.registry.js';
import { buildHierarchicalBreadcrumbs } from '../seo/spider/spider.service.js';
import { InternalLinksBlock } from '../seo/spider/InternalLinksBlock.js';
import { useLocale } from '../theme/LocaleProvider.js';
import { Breadcrumbs } from './Breadcrumbs.js';
import type { NavGraphNode } from './navigation.graph.js';

export interface AppBodyProps {
  readonly children: React.ReactNode;
  readonly currentPath: string;
  readonly navigationRegistry?: ReadonlyArray<NavigationRegistryEntry>;
  readonly isAuthenticated?: boolean;
  readonly userRole?: string | null;
  readonly consent?: ConsentDecision | null;
  readonly adsenseConfig?: AdSenseConfig;
  readonly adSlots?: ReadonlyArray<AdSlotConfig>;
  readonly showBreadcrumbs?: boolean;
  readonly showInternalLinks?: boolean;
  readonly toastRegionSlot?: React.ReactNode;
  readonly cookieBannerSlot?: React.ReactNode;
  readonly onNavigate?: (path: string) => void;
}

export const AppBody: React.FC<AppBodyProps> = ({
  children,
  currentPath,
  navigationRegistry = NAVIGATION_REGISTRY,
  isAuthenticated = false,
  userRole = null,
  consent,
  adsenseConfig,
  adSlots = [],
  showBreadcrumbs = true,
  showInternalLinks = true,
  toastRegionSlot,
  cookieBannerSlot,
  onNavigate,
}) => {
  const { locale, dir } = useLocale();
  const isAr = locale === 'ar';

  const breadcrumbNodes = useMemo<NavGraphNode[]>(() => {
    const trail = buildHierarchicalBreadcrumbs(currentPath, navigationRegistry);
    return trail.map((entry) => ({
      id: entry.id,
      path: entry.path,
      parentId: entry.parentId,
      zone:
        entry.zone === 'AUTH'
          ? 'AUTH'
          : entry.zone === 'LEGAL'
            ? 'LEGAL'
            : entry.zone === 'DASHBOARD' || entry.zone === 'ADMIN'
              ? 'DASHBOARD'
              : 'PUBLIC',
      label: entry.label,
      indexable: entry.indexable,
      showInHeader: entry.showInHeader,
      showInSidebar: entry.showInSidebar,
      showInFooter: entry.showInFooter,
    }));
  }, [currentPath, navigationRegistry]);

  const headerTopSlot = useMemo(
    () => adSlots.find((s) => s.zone === 'header_top' && s.enabled) ?? null,
    [adSlots],
  );
  const sidebarRightSlot = useMemo(
    () => adSlots.find((s) => s.zone === 'sidebar_right' && s.enabled) ?? null,
    [adSlots],
  );
  const sidebarLeftSlot = useMemo(
    () => adSlots.find((s) => s.zone === 'sidebar_left' && s.enabled) ?? null,
    [adSlots],
  );
  const inArticleSlot = useMemo(
    () => adSlots.find((s) => s.zone === 'in_article' && s.enabled) ?? null,
    [adSlots],
  );

  const hasSideAds = Boolean(adsenseConfig && (sidebarRightSlot || sidebarLeftSlot));

  return (
    <div dir={dir} className="flex flex-1 flex-col">
      <a
        href="#app-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--color-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        {isAr ? 'تخطي إلى المحتوى الرئيسي' : 'Skip to main content'}
      </a>

      <main
        id="app-main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8"
      >
        {showBreadcrumbs && breadcrumbNodes.length > 1 && (
          <div className="mb-4">
            <Breadcrumbs items={breadcrumbNodes} onNavigate={onNavigate} />
          </div>
        )}

        {adsenseConfig && headerTopSlot && (
          <div className="mb-6">
            <AdSlot
              config={adsenseConfig}
              slot={headerTopSlot}
              pathname={currentPath}
              userRole={userRole}
              consent={consent}
            />
          </div>
        )}

        <div
          className={
            hasSideAds
              ? 'grid grid-cols-1 gap-6 lg:grid-cols-12'
              : 'w-full space-y-6'
          }
        >
          {adsenseConfig && sidebarRightSlot && (
            <div className="hidden lg:col-span-2 lg:block">
              <AdSlot
                config={adsenseConfig}
                slot={sidebarRightSlot}
                pathname={currentPath}
                userRole={userRole}
                consent={consent}
              />
            </div>
          )}

          <div
            className={
              hasSideAds
                ? sidebarRightSlot && sidebarLeftSlot
                  ? 'min-w-0 space-y-6 lg:col-span-8'
                  : 'min-w-0 space-y-6 lg:col-span-9'
                : 'min-w-0 space-y-6'
            }
          >
            {children}

            {adsenseConfig && inArticleSlot && (
              <AdSlot
                config={adsenseConfig}
                slot={inArticleSlot}
                pathname={currentPath}
                userRole={userRole}
                consent={consent}
              />
            )}

            {showInternalLinks && (
              <InternalLinksBlock
                currentPath={currentPath}
                registry={navigationRegistry}
                isAuthenticated={isAuthenticated}
                userRole={userRole}
                onNavigate={onNavigate}
              />
            )}
          </div>

          {adsenseConfig && sidebarLeftSlot && (
            <div className="hidden lg:col-span-3 lg:block">
              <AdSlot
                config={adsenseConfig}
                slot={sidebarLeftSlot}
                pathname={currentPath}
                userRole={userRole}
                consent={consent}
              />
            </div>
          )}
        </div>
      </main>

      <div aria-live="polite" aria-atomic="true" className="fixed bottom-4 start-4 z-50 space-y-2">
        {toastRegionSlot}
      </div>

      {cookieBannerSlot}
    </div>
  );
};
