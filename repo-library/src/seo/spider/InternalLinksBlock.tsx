/**
 * Contextual Internal Links Builder (Spider Engine UI)
 * Renders Child/Sub-pages, Related Pages, and Sequential Previous/Next links
 * strictly from navigation.registry.ts to guarantee zero broken or orphan links.
 */
import React, { useMemo } from 'react';
import { useLocale } from '../../theme/LocaleProvider.js';
import type { NavigationRegistryEntry } from './navigation.registry.js';
import { isEntryVisibleToRole, NAVIGATION_REGISTRY } from './navigation.registry.js';
import {
  findRouteByPath,
  getChildRoutes,
  getRelatedRoutes,
  getSequentialNeighbors,
} from './spider.service.js';

export interface InternalLinksBlockProps {
  readonly currentPath: string;
  readonly registry?: ReadonlyArray<NavigationRegistryEntry>;
  readonly isAuthenticated?: boolean;
  readonly userRole?: string | null;
  readonly onNavigate?: (path: string) => void;
  readonly className?: string;
}

export const InternalLinksBlock: React.FC<InternalLinksBlockProps> = ({
  currentPath,
  registry = NAVIGATION_REGISTRY,
  isAuthenticated = false,
  userRole = null,
  onNavigate,
  className = '',
}) => {
  const { locale, dir } = useLocale();
  const isAr = locale === 'ar';

  const linkData = useMemo(() => {
    const current = findRouteByPath(currentPath, registry);
    if (!current) {
      return { current: null, children: [], related: [], previous: null, next: null };
    }
    const filterVisible = (items: ReadonlyArray<NavigationRegistryEntry>) =>
      items.filter((item) => isEntryVisibleToRole(item, { isAuthenticated, userRole }));

    const children = filterVisible(getChildRoutes(current.id, registry));
    const related = filterVisible(getRelatedRoutes(current.id, registry));
    const neighbors = getSequentialNeighbors(current.id, registry);

    return {
      current,
      children,
      related,
      previous:
        neighbors.previous &&
        isEntryVisibleToRole(neighbors.previous, { isAuthenticated, userRole })
          ? neighbors.previous
          : null,
      next:
        neighbors.next && isEntryVisibleToRole(neighbors.next, { isAuthenticated, userRole })
          ? neighbors.next
          : null,
    };
  }, [currentPath, registry, isAuthenticated, userRole]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string): void => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  if (
    !linkData.current ||
    (linkData.children.length === 0 &&
      linkData.related.length === 0 &&
      !linkData.previous &&
      !linkData.next)
  ) {
    return null;
  }

  return (
    <section
      dir={dir}
      aria-label={isAr ? 'روابط داخلية وتنقل سياقي' : 'Contextual internal navigation'}
      className={`space-y-6 border-t border-[var(--color-border)] pt-6 ${className}`}
    >
      {linkData.children.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-bold text-[var(--color-text)]">
            {isAr ? 'أقسام فرعية' : 'Sub-sections'}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {linkData.children.map((child) => (
              <a
                key={child.id}
                href={child.path}
                onClick={(e) => handleLinkClick(e, child.path)}
                className="group block rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition hover:border-[var(--color-primary)]"
              >
                <span className="block text-sm font-bold text-[var(--color-text)] group-hover:text-[var(--color-primary)]">
                  {child.label[locale]}
                </span>
                {child.description && (
                  <span className="mt-1 block text-xs leading-relaxed text-[var(--color-text-muted)]">
                    {child.description[locale]}
                  </span>
                )}
              </a>
            ))}
          </div>
        </div>
      )}

      {linkData.related.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-bold text-[var(--color-text)]">
            {isAr ? 'صفحات ذات صلة' : 'Related Pages'}
          </h2>
          <div className="flex flex-wrap gap-2">
            {linkData.related.map((rel) => (
              <a
                key={rel.id}
                href={rel.path}
                onClick={(e) => handleLinkClick(e, rel.path)}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
              >
                {rel.label[locale]}
              </a>
            ))}
          </div>
        </div>
      )}

      {(linkData.previous || linkData.next) && (
        <nav
          aria-label={isAr ? 'الصفحة السابقة والتالية' : 'Previous and next pages'}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          {linkData.previous ? (
            <a
              href={linkData.previous.path}
              onClick={(e) => handleLinkClick(e, linkData.previous!.path)}
              className="flex flex-col rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition hover:border-[var(--color-primary)]"
            >
              <span className="text-xs text-[var(--color-text-muted)]">
                {isAr ? 'الصفحة السابقة' : 'Previous Page'}
              </span>
              <span className="mt-1 text-sm font-bold text-[var(--color-text)]">
                {linkData.previous.label[locale]}
              </span>
            </a>
          ) : (
            <div />
          )}

          {linkData.next ? (
            <a
              href={linkData.next.path}
              onClick={(e) => handleLinkClick(e, linkData.next!.path)}
              className="flex flex-col rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-end transition hover:border-[var(--color-primary)]"
            >
              <span className="text-xs text-[var(--color-text-muted)]">
                {isAr ? 'الصفحة التالية' : 'Next Page'}
              </span>
              <span className="mt-1 text-sm font-bold text-[var(--color-text)]">
                {linkData.next.label[locale]}
              </span>
            </a>
          ) : (
            <div />
          )}
        </nav>
      )}
    </section>
  );
};
