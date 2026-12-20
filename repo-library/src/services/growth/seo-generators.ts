/**
 * Safe dynamic generators for /sitemap.xml, /robots.txt,
 * and Schema.org JSON-LD structured data payloads.
 */
import type {
  SeoGlobalConfig,
  SeoHreflangAlternate,
  SeoPageRule,
  SitemapDynamicEntry,
} from './seo.config.js';
import {
  buildAbsoluteUrl,
  buildDefaultHreflangAlternates,
  normalizeCanonicalBaseUrl,
  normalizePathname,
} from './seo.config.js';

export interface GrowthHttpTextResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

export type JsonLdObject = Readonly<Record<string, unknown>>;

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function sanitizePlainTextLine(value: string): string {
  return value.replace(/[\r\n\0]/g, '').trim();
}

export function safeJsonLdStringify(payload: JsonLdObject | ReadonlyArray<JsonLdObject>): string {
  return JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function formatPriority(priority: number): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(priority) ? priority : 0.5));
  return clamped.toFixed(1);
}

function formatLastMod(isoDate?: string): string {
  if (!isoDate) return '';
  const match = isoDate.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match?.[1] ?? '';
}

function renderHreflangLinks(alternates: ReadonlyArray<SeoHreflangAlternate>): string {
  return alternates
    .map(
      (alt) =>
        `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`,
    )
    .join('\n');
}

export function generateSitemapXml(
  config: SeoGlobalConfig,
  rules: ReadonlyArray<SeoPageRule>,
  dynamicEntries: ReadonlyArray<SitemapDynamicEntry> = [],
): string {
  const seenUrls = new Set<string>();
  const urlBlocks: string[] = [];

  const pushEntry = (params: {
    readonly path: string;
    readonly lastmod?: string;
    readonly changefreq: string;
    readonly priority: number;
    readonly alternates: ReadonlyArray<SeoHreflangAlternate>;
  }): void => {
    const loc = buildAbsoluteUrl(config.canonicalBaseUrl, params.path);
    if (seenUrls.has(loc)) return;
    seenUrls.add(loc);

    const lastmodDate = formatLastMod(params.lastmod ?? config.updatedAt);
    const lines: string[] = [
      '  <url>',
      `    <loc>${escapeXml(loc)}</loc>`,
      ...(lastmodDate ? [`    <lastmod>${escapeXml(lastmodDate)}</lastmod>`] : []),
      `    <changefreq>${escapeXml(params.changefreq)}</changefreq>`,
      `    <priority>${formatPriority(params.priority)}</priority>`,
    ];

    if (params.alternates.length > 0) {
      lines.push(renderHreflangLinks(params.alternates));
    }

    lines.push('  </url>');
    urlBlocks.push(lines.join('\n'));
  };

  for (const rule of rules) {
    if (!rule.index || !rule.includeInSitemap) continue;
    const alternates =
      rule.hreflangAlternates && rule.hreflangAlternates.length > 0
        ? rule.hreflangAlternates
        : buildDefaultHreflangAlternates(rule.pathPattern, config);
    pushEntry({
      path: rule.pathPattern,
      lastmod: rule.updatedAt ?? config.updatedAt,
      changefreq: rule.changefreq,
      priority: rule.priority,
      alternates,
    });
  }

  for (const entry of dynamicEntries) {
    const alternates =
      entry.hreflangAlternates && entry.hreflangAlternates.length > 0
        ? entry.hreflangAlternates
        : buildDefaultHreflangAlternates(entry.path, config);
    pushEntry({
      path: entry.path,
      lastmod: entry.lastmod ?? config.updatedAt,
      changefreq: entry.changefreq ?? 'weekly',
      priority: entry.priority ?? 0.6,
      alternates,
    });
  }

  const xhtmlNs = config.enableHreflang
    ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"'
    : '';

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${xhtmlNs}>`,
    ...urlBlocks,
    '</urlset>',
    '',
  ].join('\n');
}

export function generateRobotsTxt(
  config: SeoGlobalConfig,
  rules: ReadonlyArray<SeoPageRule>,
  extraDisallowPaths: ReadonlyArray<string> = [],
): string {
  const disallowed = new Set<string>(['/api/']);

  for (const rule of rules) {
    if (rule.index) continue;
    const clean = sanitizePlainTextLine(normalizePathname(rule.pathPattern));
    if (!clean || clean === '/') continue;
    disallowed.add(clean.endsWith('/') ? clean : `${clean}/`);
  }

  for (const extra of extraDisallowPaths) {
    const clean = sanitizePlainTextLine(extra);
    if (!clean || !clean.startsWith('/')) continue;
    disallowed.add(clean);
  }

  const baseUrl = normalizeCanonicalBaseUrl(config.canonicalBaseUrl);
  const sortedDisallows = Array.from(disallowed).sort((a, b) => a.localeCompare(b));

  return [
    'User-agent: *',
    'Allow: /',
    ...sortedDisallows.map((disallowPath) => `Disallow: ${disallowPath}`),
    '',
    `Sitemap: ${sanitizePlainTextLine(baseUrl)}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapHttpResponse(
  config: SeoGlobalConfig,
  rules: ReadonlyArray<SeoPageRule>,
  dynamicEntries: ReadonlyArray<SitemapDynamicEntry> = [],
): GrowthHttpTextResponse {
  return {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
    body: generateSitemapXml(config, rules, dynamicEntries),
  };
}

export function buildRobotsTxtHttpResponse(
  config: SeoGlobalConfig,
  rules: ReadonlyArray<SeoPageRule>,
  extraDisallowPaths: ReadonlyArray<string> = [],
): GrowthHttpTextResponse {
  return {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
    body: generateRobotsTxt(config, rules, extraDisallowPaths),
  };
}

export function buildOrganizationJsonLd(config: SeoGlobalConfig): JsonLdObject {
  const baseUrl = normalizeCanonicalBaseUrl(config.canonicalBaseUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: config.organizationName || config.siteName,
    url: `${baseUrl}/`,
    logo: buildAbsoluteUrl(baseUrl, config.organizationLogoUrl),
  };
}

export function buildWebSiteJsonLd(
  config: SeoGlobalConfig,
  searchPathTemplate?: string,
): JsonLdObject {
  const baseUrl = normalizeCanonicalBaseUrl(config.canonicalBaseUrl);
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: config.siteName,
    url: `${baseUrl}/`,
    inLanguage: config.defaultLocale,
  };

  if (searchPathTemplate && searchPathTemplate.includes('{search_term_string}')) {
    schema.potentialAction = {
      '@type': 'SearchAction',
      target: buildAbsoluteUrl(baseUrl, searchPathTemplate),
      'query-input': 'required name=search_term_string',
    };
  }

  return schema;
}

export function buildBreadcrumbJsonLd(
  config: SeoGlobalConfig,
  items: ReadonlyArray<{ readonly name: string; readonly path: string }>,
): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: buildAbsoluteUrl(config.canonicalBaseUrl, item.path),
    })),
  };
}

export function buildArticleJsonLd(
  config: SeoGlobalConfig,
  article: {
    readonly headline: string;
    readonly description: string;
    readonly path: string;
    readonly imagePath?: string;
    readonly datePublished: string;
    readonly dateModified?: string;
    readonly authorName: string;
  },
): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.headline,
    description: article.description,
    mainEntityOfPage: buildAbsoluteUrl(config.canonicalBaseUrl, article.path),
    image: buildAbsoluteUrl(
      config.canonicalBaseUrl,
      article.imagePath ?? config.defaultOgImage,
    ),
    datePublished: article.datePublished,
    dateModified: article.dateModified ?? article.datePublished,
    author: {
      '@type': 'Person',
      name: article.authorName,
    },
    publisher: {
      '@type': 'Organization',
      name: config.organizationName || config.siteName,
      logo: {
        '@type': 'ImageObject',
        url: buildAbsoluteUrl(config.canonicalBaseUrl, config.organizationLogoUrl),
      },
    },
  };
}

export function buildProductJsonLd(
  config: SeoGlobalConfig,
  product: {
    readonly name: string;
    readonly description: string;
    readonly path: string;
    readonly imagePath?: string;
    readonly sku?: string;
    readonly price: number;
    readonly currency: string;
    readonly inStock?: boolean;
  },
): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: buildAbsoluteUrl(
      config.canonicalBaseUrl,
      product.imagePath ?? config.defaultOgImage,
    ),
    ...(product.sku ? { sku: product.sku } : {}),
    offers: {
      '@type': 'Offer',
      url: buildAbsoluteUrl(config.canonicalBaseUrl, product.path),
      priceCurrency: product.currency.toUpperCase(),
      price: product.price.toFixed(2),
      availability:
        product.inStock === false
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock',
    },
  };
}

export function buildFaqJsonLd(
  items: ReadonlyArray<{ readonly question: string; readonly answer: string }>,
): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((entry) => ({
      '@type': 'Question',
      name: entry.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: entry.answer,
      },
    })),
  };
}
