import { useLocale } from '../theme/LocaleProvider.js';
import type { NavGraphNode } from './navigation.graph.js';

export function Sidebar({ brandName, currentPath, items, isOpenMobile, onCloseMobile, onNavigate }: { brandName?: string; currentPath: string; items: ReadonlyArray<NavGraphNode>; isOpenMobile: boolean; onCloseMobile: () => void; onNavigate?: (path: string) => void }) {
  const { locale, dict } = useLocale();
  const list = (
    <nav className="flex-1 space-y-1 p-3">
      {items.map((item) => (
        <a key={item.id} href={item.path} onClick={(e) => { if (onNavigate) { e.preventDefault(); onNavigate(item.path); } onCloseMobile(); }} className={`flex min-h-[44px] items-center rounded-lg px-3.5 text-sm font-medium ${currentPath === item.path ? 'bg-indigo-700 text-white' : 'text-slate-300 hover:bg-slate-800'}`}>{item.label[locale]}</a>
      ))}
    </nav>
  );
  return (
    <>
      <aside className="hidden w-64 shrink-0 flex-col bg-slate-900 text-slate-100 lg:flex">
        <div className="border-b border-slate-800 px-5 py-5 text-base font-bold text-white">{brandName ?? dict.brandName}</div>
        {list}
      </aside>
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <aside className="flex w-72 max-w-[85vw] flex-col bg-slate-900 text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4"><strong>{brandName ?? dict.brandName}</strong><button type="button" onClick={onCloseMobile} className="min-h-[40px] min-w-[40px]">✕</button></div>
            {list}
          </aside>
          <button type="button" aria-label="إغلاق" onClick={onCloseMobile} className="flex-1 bg-slate-950/50" />
        </div>
      )}
    </>
  );
}
