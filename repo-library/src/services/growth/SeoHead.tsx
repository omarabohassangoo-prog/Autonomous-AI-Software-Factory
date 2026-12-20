/**
 * Reusable SEO head manager synchronizing document title, meta tags,
 * OpenGraph/Twitter cards, canonical URL, hreflang links, verification codes,
 * and safely serialized JSON-LD structured data.
 */
import { useEffect } from 'react';
import type { SeoGlobalConfig, SeoPageRule } from './seo.config.js';
import { resolveSeoMetaForPath } from './seo.config.js';
import type { JsonLdObject } from './seo-generators.js';
import { safeJsonLdStringify } from './seo-generators.js';

export interface SeoHeadProps {
  readonly config: SeoGlobalConfig;
  readonly rules: ReadonlyArray<SeoPageRule>;
  readonly pathname: string;
  readonly title?: string;
  readonly description?: string;
  readonly ogImage?: string;
  readonly ogType?: 'website' | 'article' | 'product';
  readonly canonicalUrl?: string;
  readonly index?: boolean;
  readonly follow?: boolean;
  readonly jsonLd?: JsonLdObject | ReadonlyArray<JsonLdObject>;
}

const JSON_LD_SCRIPT_ID = 'growth-seo-jsonld';
const HREFLANG_ATTR = 'data-growth-seo-hreflang';

function upsertMeta(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string,
): void {
  const selector = `meta[${attrName}="${attrValue}"]`;
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!content) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.content = content;
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = href;
}

export function SeoHead({
  config,
  rules,
  pathname,
  title,
  description,
  ogImage,
  ogType = 'website',
  canonicalUrl,
  index,
  follow,
  jsonLd,
}: SeoHeadProps): null {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const resolved = resolveSeoMetaForPath({
      pathname,
      config,
      rules,
      overrideTitle: title,
      overrideDescription: description,
      overrideOgImage: ogImage,
      overrideCanonicalUrl: canonicalUrl,
      overrideIndex: index,
      overrideFollow: follow,
    });

    document.title = resolved.title;

    upsertMeta('name', 'description', resolved.description);
    upsertMeta('name', 'robots', resolved.robotsDirective);
    upsertMeta('name', 'google-site-verification', config.googleVerificationCode.trim());
    upsertMeta('name', 'msvalidate.01', config.bingVerificationCode.trim());

    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:site_name', config.siteName);
    upsertMeta('property', 'og:title', resolved.title);
    upsertMeta('property', 'og:description', resolved.description);
    upsertMeta('property', 'og:url', resolved.canonicalUrl);
    upsertMeta('property', 'og:image', resolved.ogImage);
    upsertMeta('property', 'og:locale', config.defaultLocale === 'ar' ? 'ar_AR' : 'en_US');

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', resolved.title);
    upsertMeta('name', 'twitter:description', resolved.description);
    upsertMeta('name', 'twitter:image', resolved.ogImage);
    upsertMeta('name', 'twitter:site', config.twitterHandle.trim());

    upsertCanonical(resolved.canonicalUrl);

    const oldAlternates = document.head.querySelectorAll(`link[${HREFLANG_ATTR}="true"]`);
    oldAlternates.forEach((node) => node.remove());

    for (const alt of resolved.hreflangAlternates) {
      const link = document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = alt.hreflang;
      link.href = alt.href;
      link.setAttribute(HREFLANG_ATTR, 'true');
      document.head.appendChild(link);
    }

    const existingJsonLd = document.getElementById(JSON_LD_SCRIPT_ID);
    if (!jsonLd) {
      existingJsonLd?.remove();
    } else {
      const script = existingJsonLd ?? document.createElement('script');
      script.id = JSON_LD_SCRIPT_ID;
      script.setAttribute('type', 'application/ld+json');
      script.textContent = safeJsonLdStringify(jsonLd);
      if (!existingJsonLd) {
        document.head.appendChild(script);
      }
    }
  }, [config, rules, pathname, title, description, ogImage, ogType, canonicalUrl, index, follow, jsonLd]);

  return null;
}
