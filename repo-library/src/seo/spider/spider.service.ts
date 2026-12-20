/**
 * Spider — Internal Linking, Dead-Link Guard, Orphan Detection,
 * Breadcrumb JSON-LD Builder, and Sitemap/Robots Synchronizer.
 */
import type { LocaleCode } from '../../types/common.types.js';
import type { SeoGlobalConfig, SeoPageRule } from '../../services/growth/seo.config.js';
import { normalizePathname } from '../../services/growth/seo.config.js';
import type { JsonLdObject } from '../../services/growth/seo-generators.js';
import {
  buildBreadcrumbJsonLd,
  generateRobotsTxt,
  generateSitemapXml,
} from '../../services/growth/seo-generators.js';
import type { NavigationRegistryEntry } from './navigation.registry.js';
import { NAVIGATION_REGISTRY } from './navigation.registry.js';

export interface BrokenInternalLinkFinding {
  readonly sourceId: string;
  readonly field: 'parentId' | 'relatedIds';
  readonly targetRef: string;
}

export interface SpiderAuditReport {
  readonly valid: boolean;
  readonly totalRoutes: number;
  readonly publicIndexableRoutes: number;
  readonly duplicateIds: ReadonlyArray<string>;
  readonly duplicatePaths: ReadonlyArray<string>;
  readonly brokenLinks: ReadonlyArray<BrokenInternalLinkFinding>;
  readonly cycleIds: ReadonlyArray<string>;
  readonly orphanPublicPaths: ReadonlyArray<string>;
}

export function findRouteByPath(
  pathname: string,
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): NavigationRegistryEntry | null {
  const normalized = normalizePathname(pathname).toLowerCase();
  const exact = registry.find((entry) => normalizePathname(entry.path).toLowerCase() === normalized);
  if (exact) return exact;
  return null;
}

export function isValidInternalHref(
  href: string,
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): boolean {
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#')) return true;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return true;
  if (!trimmed.startsWith('/')) return false;
  return findRouteByPath(trimmed, registry) !== null;
}

export function assertValidInternalLink(
  href: string,
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): string {
  if (!isValidInternalHref(href, registry)) {
    throw new Error(`INTERNAL_DEAD_LINK_DETECTED: Route "${href}" is not registered in navigation.registry.ts`);
  }
  return href;
}

export function getChildRoutes(
  currentId: string,
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): ReadonlyArray<NavigationRegistryEntry> {
  return registry
    .filter((entry) => entry.parentId === currentId)
    .sort((a, b) => a.order - b.order);
}

export function getRelatedRoutes(
  currentId: string,
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): ReadonlyArray<NavigationRegistryEntry> {
  const byId = new Map(registry.map((entry) => [entry.id, entry]));
  const current = byId.get(currentId);
  if (!current) return [];
  const results: NavigationRegistryEntry[] = [];
  const seen = new Set<string>([currentId]);
  for (const relId of current.relatedIds) {
    if (seen.has(relId)) continue;
    const target = byId.get(relId);
    if (target) {
      seen.add(relId);
      results.push(target);
    }
  }
  return results;
}

export function getSequentialNeighbors(
  currentId: string,
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): {
  readonly previous: NavigationRegistryEntry | null;
  readonly next: NavigationRegistryEntry | null;
} {
  const current = registry.find((entry) => entry.id === currentId);
  if (!current) return { previous: null, next: null };

  const siblings = registry
    .filter((entry) => entry.zone === current.zone && entry.indexable === current.indexable)
    .sort((a, b) => a.order - b.order);

  const index = siblings.findIndex((entry) => entry.id === currentId);
  if (index === -1) return { previous: null, next: null };

  return {
    previous: index > 0 ? siblings[index - 1] ?? null : null,
    next: index < siblings.length - 1 ? siblings[index + 1] ?? null : null,
  };
}

export function buildHierarchicalBreadcrumbs(
  pathname: string,
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): ReadonlyArray<NavigationRegistryEntry> {
  const byId = new Map(registry.map((entry) => [entry.id, entry]));
  let current: NavigationRegistryEntry | undefined = findRouteByPath(pathname, registry) ?? undefined;
  const trail: NavigationRegistryEntry[] = [];
  const seen = new Set<string>();

  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    trail.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }

  return trail;
}

export function buildBreadcrumbSchemaFromRegistry(
  pathname: string,
  config: SeoGlobalConfig,
  locale: LocaleCode = 'ar',
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): JsonLdObject | null {
  const trail = buildHierarchicalBreadcrumbs(pathname, registry);
  if (trail.length === 0) return null;
  return buildBreadcrumbJsonLd(
    config,
    trail.map((node) => ({
      name: node.label[locale],
      path: node.path,
    })),
  );
}

export function validateNavigationGraph(
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): SpiderAuditReport {
  const seenIds = new Set<string>();
  const duplicateIds = new Set<string>();
  const seenPaths = new Set<string>();
  const duplicatePaths = new Set<string>();
  const byId = new Map<string, NavigationRegistryEntry>();

  for (const entry of registry) {
    if (seenIds.has(entry.id)) duplicateIds.add(entry.id);
    seenIds.add(entry.id);
    byId.set(entry.id, entry);

    const normalized = normalizePathname(entry.path).toLowerCase();
    if (seenPaths.has(normalized)) duplicatePaths.add(normalized);
    seenPaths.add(normalized);
  }

  const brokenLinks: BrokenInternalLinkFinding[] = [];
  const incomingCount = new Map<string, number>();

  for (const entry of registry) {
    incomingCount.set(entry.id, 0);
  }

  for (const entry of registry) {
    if (entry.showInHeader || entry.showInFooter) {
      incomingCount.set(entry.id, (incomingCount.get(entry.id) ?? 0) + 1);
    }

    if (entry.parentId !== null) {
      const parent = byId.get(entry.parentId);
      if (!parent) {
        brokenLinks.push({
          sourceId: entry.id,
          field: 'parentId',
          targetRef: entry.parentId,
        });
      } else {
        // Parent directory links down to child
        incomingCount.set(entry.id, (incomingCount.get(entry.id) ?? 0) + 1);
        // Breadcrumbs link up to parent
        incomingCount.set(parent.id, (incomingCount.get(parent.id) ?? 0) + 1);
      }
    }

    for (const relId of entry.relatedIds) {
      const target = byId.get(relId);
      if (!target) {
        brokenLinks.push({
          sourceId: entry.id,
          field: 'relatedIds',
          targetRef: relId,
        });
      } else {
        incomingCount.set(target.id, (incomingCount.get(target.id) ?? 0) + 1);
      }
    }
  }

  const cycleIds: string[] = [];
  for (const entry of registry) {
    const visited = new Set<string>();
    let cur: NavigationRegistryEntry | undefined = entry;
    while (cur && cur.parentId) {
      if (visited.has(cur.id)) {
        cycleIds.push(entry.id);
        break;
      }
      visited.add(cur.id);
      cur = byId.get(cur.parentId);
    }
  }

  const publicIndexable = registry.filter(
    (entry) => (entry.zone === 'PUBLIC' || entry.zone === 'LEGAL') && entry.indexable,
  );
  const orphanPublicPaths = publicIndexable
    .filter((entry) => entry.path !== '/' && (incomingCount.get(entry.id) ?? 0) === 0)
    .map((entry) => entry.path);

  return {
    valid:
      duplicateIds.size === 0 &&
      duplicatePaths.size === 0 &&
      brokenLinks.length === 0 &&
      cycleIds.length === 0 &&
      orphanPublicPaths.length === 0,
    totalRoutes: registry.length,
    publicIndexableRoutes: publicIndexable.length,
    duplicateIds: Array.from(duplicateIds),
    duplicatePaths: Array.from(duplicatePaths),
    brokenLinks,
    cycleIds,
    orphanPublicPaths,
  };
}

export function syncRegistryToSeoRules(
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): ReadonlyArray<SeoPageRule> {
  return registry.map((entry) => ({
    id: `seo_${entry.id}`,
    pathPattern: entry.path,
    labelAr: entry.label.ar,
    index: entry.indexable,
    follow: entry.follow,
    includeInSitemap: entry.indexable && entry.showInSitemap,
    changefreq: entry.changefreq,
    priority: entry.priority,
    ...(entry.description ? { customDescription: entry.description.ar } : {}),
  }));
}

export function generateSpiderSitemapXml(
  config: SeoGlobalConfig,
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): string {
  return generateSitemapXml(config, syncRegistryToSeoRules(registry));
}

export function generateSpiderRobotsTxt(
  config: SeoGlobalConfig,
  registry: ReadonlyArray<NavigationRegistryEntry> = NAVIGATION_REGISTRY,
): string {
  return generateRobotsTxt(config, syncRegistryToSeoRules(registry));
}
