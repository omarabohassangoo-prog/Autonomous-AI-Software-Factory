import { useLocale } from '../theme/LocaleProvider.js';
import type { NavGraphNode } from './navigation.graph.js';

export function Footer({ brandName, version = '1.0.0', links, onNavigate, onOpenCookiePrefs }: { brandName?: string; version?: string; links: ReadonlyArray<NavGraphNode>; onNavigate?: (path: string) => void; onOpenCookiePrefs?: () => void }) {
  const { locale, dict } = useLocale();
  const footerLinks = links.filter((l) => l.showInFooter);
  return (
    <footer className="border-t border-slate-200 bg-white px-4 py-8 text-xs text-slate-600 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><strong className="text-slate-900">{brandName ?? dict.brandName}</strong> · © {new Date().getFullYear()} {dict.rightsReserved}</div>
        <div className="flex flex-wrap items-center gap-4">
          {footerLinks.map((n) => <a key={n.id} href={n.path} onClick={(e) => { if (onNavigate) { e.preventDefault(); onNavigate(n.path); } }} className="hover:text-indigo-700 hover:underline">{n.label[locale]}</a>)}
          {onOpenCookiePrefs && <button type="button" onClick={onOpenCookiePrefs} className="font-semibold text-indigo-700 hover:underline">{dict.cookiePreferences}</button>}
          <span className="font-mono text-[11px]" dir="ltr">v{version}</span>
        </div>
      </div>
    </footer>
  );
}
