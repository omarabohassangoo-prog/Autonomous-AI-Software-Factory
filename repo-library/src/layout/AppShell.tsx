import { useMemo, useState, type ReactNode } from 'react';
import { useLocale } from '../theme/LocaleProvider.js';
import { Breadcrumbs } from './Breadcrumbs.js';
import { Footer } from './Footer.js';
import { Header } from './Header.js';
import { DEFAULT_NAVIGATION_GRAPH, resolveBreadcrumbTrail, type NavGraphNode } from './navigation.graph.js';
import { SeoHead, type SeoHeadProps } from './SeoHead.js';
import { Sidebar } from './Sidebar.js';

export function AppShell({ children, currentPath, variant = 'public', brandName, seo, navigationGraph = DEFAULT_NAVIGATION_GRAPH, onNavigate, onOpenCookiePrefs }: { children: ReactNode; currentPath: string; variant?: 'public' | 'dashboard'; brandName?: string; seo?: SeoHeadProps; navigationGraph?: ReadonlyArray<NavGraphNode>; onNavigate?: (path: string) => void; onOpenCookiePrefs?: () => void }) {
  const { dir } = useLocale();
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerItems = useMemo(() => navigationGraph.filter((n) => n.showInHeader), [navigationGraph]);
  const sidebarItems = useMemo(() => navigationGraph.filter((n) => n.showInSidebar), [navigationGraph]);
  const crumbs = useMemo(() => resolveBreadcrumbTrail(currentPath, navigationGraph), [currentPath, navigationGraph]);
  const showSidebar = variant === 'dashboard';
  return (
    <div dir={dir} className="flex min-h-screen flex-col bg-slate-50 text-slate-900 overflow-x-hidden">
      {seo && <SeoHead {...seo} />}
      <div className="flex flex-1">
        {showSidebar && <Sidebar brandName={brandName} currentPath={currentPath} items={sidebarItems} isOpenMobile={mobileOpen} onCloseMobile={() => setMobileOpen(false)} onNavigate={onNavigate} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <Header brandName={brandName} currentPath={currentPath} navItems={showSidebar ? [] : headerItems} showSidebarToggle={showSidebar} onToggleSidebar={() => setMobileOpen(true)} onNavigate={onNavigate} />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {crumbs.length > 1 && <div className="mb-4"><Breadcrumbs items={crumbs} onNavigate={onNavigate} /></div>}
            {children}
          </main>
          <Footer brandName={brandName} links={navigationGraph} onNavigate={onNavigate} onOpenCookiePrefs={onOpenCookiePrefs} />
        </div>
      </div>
    </div>
  );
}
