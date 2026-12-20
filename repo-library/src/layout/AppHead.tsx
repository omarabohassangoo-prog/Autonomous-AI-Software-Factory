/**
 * <head> — Dynamic Head & Resource Manager
 * Manages title, meta description, canonical, hreflang (ar/en/x-default),
 * OpenGraph/Twitter cards, theme-color, favicon/manifest, font preloads,
 * CSP nonce support, AdSense, GA4 (Consent Mode v2), and JSON-LD Schema.org.
 */
import React, { useEffect, useMemo } from 'react';
import type { ConsentDecision } from '../types/session-cookie.types.js';
import type { AdSenseConfig } from '../services/growth/adsense.config.js';
import { AdSenseScript } from '../services/growth/AdSenseScript.js';
import type { AnalyticsConfig } from '../services/growth/analytics.config.js';
import { GoogleAnalytics } from '../services/growth/GoogleAnalytics.js';
import type { SeoGlobalConfig, SeoPageRule } from '../services/growth/seo.config.js';
import { DEFAULT_SEO_CONFIG } from '../services/growth/seo.config.js';
import type { JsonLdObject } from '../services/growth/seo-generators.js';
import { buildOrganizationJsonLd } from '../services/growth/seo-generators.js';
import { SeoHead } from '../services/growth/SeoHead.js';
import type { NavigationRegistryEntry } from '../seo/spider/navigation.registry.js';
import { NAVIGATION_REGISTRY } from '../seo/spider/navigation.registry.js';
import {
  buildBreadcrumbSchemaFromRegistry,
  syncRegistryToSeoRules,
} from '../seo/spider/spider.service.js';
import { useLocale } from '../theme/LocaleProvider.js';

export interface FontPreloadSlot {
  readonly href: string;
  readonly type?: string;
  readonly crossOrigin?: 'anonymous' | 'use-credentials';
}

export interface AppHeadProps {
  readonly pathname: string;
  readonly seoConfig?: SeoGlobalConfig;
  readonly seoRules?: ReadonlyArray<SeoPageRule>;
  readonly navigationRegistry?: ReadonlyArray<NavigationRegistryEntry>;
  readonly title?: string;
  readonly description?: string;
  readonly ogImage?: string;
  readonly ogType?: 'website' | 'article' | 'product';
  readonly canonicalUrl?: string;
  readonly index?: boolean;
  readonly follow?: boolean;
  readonly themeColor?: string;
  readonly faviconHref?: string;
  readonly manifestHref?: string;
  readonly fontPreloads?: ReadonlyArray<FontPreloadSlot>;
  readonly cspNonce?: string;
  readonly adsenseConfig?: AdSenseConfig;
  readonly analyticsConfig?: AnalyticsConfig;
  readonly userRole?: string | null;
  readonly consent?: ConsentDecision | null;
  readonly extraJsonLd?: ReadonlyArray<JsonLdObject>;
}

const RESOURCE_ATTR = 'data-app-head-resource';

function upsertLinkTag(
  id: string,
  rel: string,
  href: string,
  extras?: Readonly<Record<string, string>>,
): void {
  const existing = document.getElementById(id) as HTMLLinkElement | null;
  if (!href) {
    existing?.remove();
    return;
  }
  const link = existing ?? document.createElement('link');
  link.id = id;
  link.rel = rel;
  link.href = href;
  link.setAttribute(RESOURCE_ATTR, 'true');
  if (extras) {
    for (const [k, v] of Object.entries(extras)) {
      link.setAttribute(k, v);
    }
  }
  if (!existing) {
    document.head.appendChild(link);
  }
}

export const AppHead: React.FC<AppHeadProps> = ({
  pathname,
  seoConfig = DEFAULT_SEO_CONFIG,
  seoRules,
  navigationRegistry = NAVIGATION_REGISTRY,
  title,
  description,
  ogImage,
  ogType = 'website',
  canonicalUrl,
  index,
  follow,
  themeColor = '#0f172a',
  faviconHref = '/favicon.ico',
  manifestHref = '/manifest.webmanifest',
  fontPreloads = [],
  cspNonce,
  adsenseConfig,
  analyticsConfig,
  userRole = null,
  consent,
  extraJsonLd = [],
}) => {
  const { locale } = useLocale();

  const resolvedRules = useMemo<ReadonlyArray<SeoPageRule>>(
    () => seoRules ?? syncRegistryToSeoRules(navigationRegistry),
    [seoRules, navigationRegistry],
  );

  const combinedJsonLd = useMemo<ReadonlyArray<JsonLdObject>>(() => {
    const schemas: JsonLdObject[] = [buildOrganizationJsonLd(seoConfig)];
    const breadcrumbSchema = buildBreadcrumbSchemaFromRegistry(
      pathname,
      seoConfig,
      locale,
      navigationRegistry,
    );
    if (breadcrumbSchema) {
      schemas.push(breadcrumbSchema);
    }
    for (const item of extraJsonLd) {
      schemas.push(item);
    }
    return schemas;
  }, [seoConfig, pathname, locale, navigationRegistry, extraJsonLd]);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    let themeMeta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!themeMeta) {
      themeMeta = document.createElement('meta');
      themeMeta.name = 'theme-color';
      document.head.appendChild(themeMeta);
    }
    themeMeta.content = themeColor;

    if (cspNonce) {
      let nonceMeta = document.head.querySelector<HTMLMetaElement>('meta[name="csp-nonce"]');
      if (!nonceMeta) {
        nonceMeta = document.createElement('meta');
        nonceMeta.name = 'csp-nonce';
        document.head.appendChild(nonceMeta);
      }
      nonceMeta.content = cspNonce;
      const jsonLdScript = document.getElementById('growth-seo-jsonld');
      if (jsonLdScript) {
        jsonLdScript.setAttribute('nonce', cspNonce);
      }
    }

    upsertLinkTag('app-head-favicon', 'icon', faviconHref);
    upsertLinkTag('app-head-manifest', 'manifest', manifestHref);

    const oldPreloads = document.head.querySelectorAll('link[data-app-head-preload="true"]');
    oldPreloads.forEach((node) => node.remove());

    for (const font of fontPreloads) {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'font';
      link.href = font.href;
      if (font.type) link.type = font.type;
      link.crossOrigin = font.crossOrigin ?? 'anonymous';
      link.setAttribute('data-app-head-preload', 'true');
      document.head.appendChild(link);
    }
  }, [themeColor, faviconHref, manifestHref, fontPreloads, cspNonce]);

  return (
    <>
      <SeoHead
        config={seoConfig}
        rules={resolvedRules}
        pathname={pathname}
        title={title}
        description={description}
        ogImage={ogImage}
        ogType={ogType}
        canonicalUrl={canonicalUrl}
        index={index}
        follow={follow}
        jsonLd={combinedJsonLd}
      />
      {adsenseConfig && (
        <AdSenseScript
          config={adsenseConfig}
          pathname={pathname}
          userRole={userRole}
          consent={consent}
        />
      )}
      {analyticsConfig && (
        <GoogleAnalytics
          config={analyticsConfig}
          pathname={pathname}
          pageTitle={title}
          consent={consent}
        />
      )}
    </>
  );
};
