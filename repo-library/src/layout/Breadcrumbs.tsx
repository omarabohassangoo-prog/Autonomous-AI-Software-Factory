import { useLocale } from '../theme/LocaleProvider.js';
import type { NavGraphNode } from './navigation.graph.js';

export function Breadcrumbs({ items, onNavigate }: { items: ReadonlyArray<NavGraphNode>; onNavigate?: (path: string) => void }) {
  const { locale } = useLocale();
  if (items.length === 0) return null;
  return (
    <nav aria-label={locale === 'ar' ? 'مسار التنقل' : 'Breadcrumb'} className="text-xs text-slate-500">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((node, i) => {
          const isLast = i === items.length - 1;
          return (
            <li key={node.id} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden="true">/</span>}
              {isLast ? <span aria-current="page" className="font-semibold text-slate-900">{node.label[locale]}</span> : (
                <a href={node.path} onClick={(e) => { if (onNavigate) { e.preventDefault(); onNavigate(node.path); } }} className="hover:underline">{node.label[locale]}</a>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
