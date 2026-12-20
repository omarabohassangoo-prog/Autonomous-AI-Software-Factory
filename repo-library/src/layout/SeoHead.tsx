import { useEffect } from 'react';
import type { JsonObject, LocaleCode } from '../types/common.types.js';

export interface SeoHeadProps {
  title: string; description: string; canonicalUrl: string; siteName?: string; locale?: LocaleCode;
  ogImageUrl?: string; noIndex?: boolean; alternateUrls?: Readonly<{ ar: string; en: string; xDefault?: string }>;
  jsonLd?: JsonObject | ReadonlyArray<JsonObject>;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string, hreflang?: string) {
  const sel = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector(sel) as HTMLLinkElement | null;
  if (!el) { el = document.createElement('link'); el.setAttribute('rel', rel); if (hreflang) el.setAttribute('hreflang', hreflang); document.head.appendChild(el); }
  el.setAttribute('href', href);
}

export function SeoHead({ title, description, canonicalUrl, siteName = 'المنصة الذكية', locale = 'ar', ogImageUrl, noIndex = false, alternateUrls, jsonLd }: SeoHeadProps) {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = `${title} | ${siteName}`;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:locale', locale === 'ar' ? 'ar_AR' : 'en_US');
    upsertMeta('name', 'twitter:card', ogImageUrl ? 'summary_large_image' : 'summary');
    if (ogImageUrl) upsertMeta('property', 'og:image', ogImageUrl);
    upsertLink('canonical', canonicalUrl);
    if (alternateUrls) {
      upsertLink('alternate', alternateUrls.ar, 'ar');
      upsertLink('alternate', alternateUrls.en, 'en');
      upsertLink('alternate', alternateUrls.xDefault ?? alternateUrls.ar, 'x-default');
    }
    const id = 'factory-seo-jsonld';
    document.getElementById(id)?.remove();
    if (jsonLd) {
      const script = document.createElement('script');
      script.id = id; script.type = 'application/ld+json'; script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
    return () => { document.getElementById(id)?.remove(); };
  }, [title, description, canonicalUrl, siteName, locale, ogImageUrl, noIndex, alternateUrls, jsonLd]);
  return null;
}
