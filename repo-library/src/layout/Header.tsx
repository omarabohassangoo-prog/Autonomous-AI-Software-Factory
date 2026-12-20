import { LocaleSwitcher, useLocale } from '../theme/LocaleProvider.js';
import { ThemeSwitcher } from '../theme/ThemeProvider.js';
import type { NavGraphNode } from './navigation.graph.js';

export function Header({ brandName, currentPath, navItems, showSidebarToggle = false, onToggleSidebar, onNavigate }: { brandName?: string; currentPath: string; navItems: ReadonlyArray<NavGraphNode>; showSidebarToggle?: boolean; onToggleSidebar?: () => void; onNavigate?: (path: string) => void }) {
  const { locale, dict } = useLocale();
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          {showSidebarToggle && <button type="button" onClick={onToggleSidebar} aria-label="فتح القائمة" className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-200 px-2 lg:hidden">☰</button>}
          <a href="/" onClick={(e) => { if (onNavigate) { e.preventDefault(); onNavigate('/'); } }} className="whitespace-nowrap text-base font-bold text-slate-900">{brandName ?? dict.brandName}</a>
          <nav className="ms-4 hidden items-center gap-1 lg:flex">
            {navItems.map((n) => <a key={n.id} href={n.path} onClick={(e) => { if (onNavigate) { e.preventDefault(); onNavigate(n.path); } }} className={`rounded-lg px-3 py-2 text-xs font-medium ${currentPath === n.path ? 'bg-indigo-50 text-indigo-800' : 'text-slate-600 hover:bg-slate-100'}`}>{n.label[locale]}</a>)}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <ThemeSwitcher locale={locale} className="hidden sm:inline-block" />
          <LocaleSwitcher />
        </div>
      </div>
    </header>
  );
}
