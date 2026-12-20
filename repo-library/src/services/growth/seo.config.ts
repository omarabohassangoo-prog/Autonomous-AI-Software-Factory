/**
 * Advanced SEO configuration, per-route indexability rules,
 * and canonical / title / hreflang resolution helpers.
 */
import type { IsoDateString } from '../../types/common.types.js';

export type SeoChangeFreq =
  | 'always'
  | 'hourly'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'never';

export type SeoLocale = 'ar' | 'en';

export interface SeoHreflangAlternate {
  readonly hreflang: SeoLocale | 'x-default';
  readonly href: string;
}

export interface SeoGlobalConfig {
  readonly siteName: string;
  readonly titleTemplate: string;
  readonly defaultTitle: string;
  readonly defaultDescription: string;
  readonly defaultOgImage: string;
  readonly canonicalBaseUrl: string;
  readonly googleVerificationCode: string;
  readonly bingVerificationCode: string;
  readonly enableHreflang: boolean;
  readonly defaultLocale: SeoLocale;
  readonly supportedLocales: ReadonlyArray<SeoLocale>;
  readonly twitterHandle: string;
  readonly organizationName: string;
  readonly organizationLogoUrl: string;
  readonly updatedAt: IsoDateString;
}

export interface SeoPageRule {
  readonly id: string;
  readonly pathPattern: string;
  readonly labelAr: string;
  readonly index: boolean;
  readonly follow: boolean;
  readonly includeInSitemap: boolean;
  readonly changefreq: SeoChangeFreq;
  readonly priority: number;
  readonly customTitle?: string;
  readonly customDescription?: string;
  readonly ogImage?: string;
  readonly canonicalUrl?: string;
  readonly hreflangAlternates?: ReadonlyArray<SeoHreflangAlternate>;
  readonly updatedAt?: IsoDateString;
}

export interface SitemapDynamicEntry {
  readonly path: string;
  readonly lastmod?: IsoDateString;
  readonly changefreq?: SeoChangeFreq;
  readonly priority?: number;
  readonly hreflangAlternates?: ReadonlyArray<SeoHreflangAlternate>;
}

export interface ResolvedSeoMeta {
  readonly title: string;
  readonly description: string;
  readonly robotsDirective: string;
  readonly index: boolean;
  readonly follow: boolean;
  readonly canonicalUrl: string;
  readonly ogImage: string;
  readonly hreflangAlternates: ReadonlyArray<SeoHreflangAlternate>;
  readonly matchedRule: SeoPageRule | null;
}

export const DEFAULT_SEO_CONFIG: SeoGlobalConfig = {
  siteName: 'منصة الأعمال الذكية',
  titleTemplate: '%s | {{site_name}}',
  defaultTitle: 'منصة الأعمال الذكية — حلول رقمية متكاملة',
  defaultDescription:
    'منصة عربية متكاملة لإدارة العمليات والخدمات والمنتجات الرقمية بمعايير أمان وأداء عالية.',
  defaultOgImage: '/assets/og-default.png',
  canonicalBaseUrl: 'https://example.com',
  googleVerificationCode: '',
  bingVerificationCode: '',
  enableHreflang: true,
  defaultLocale: 'ar',
  supportedLocales: ['ar', 'en'],
  twitterHandle: '',
  organizationName: 'منصة الأعمال الذكية',
  organizationLogoUrl: '/assets/logo.png',
  updatedAt: '2026-12-20T00:00:00.000Z',
};

export const DEFAULT_SEO_PAGE_RULES: ReadonlyArray<SeoPageRule> = [
  {
    id: 'seo-home',
    pathPattern: '/',
    labelAr: 'الصفحة الرئيسية',
    index: true,
    follow: true,
    includeInSitemap: true,
    changefreq: 'daily',
    priority: 1.0,
  },
  {
    id: 'seo-about',
    pathPattern: '/about',
    labelAr: 'من نحن',
    index: true,
    follow: true,
    includeInSitemap: true,
    changefreq: 'monthly',
    priority: 0.8,
  },
  {
    id: 'seo-contact',
    pathPattern: '/contact',
    labelAr: 'تواصل معنا',
    index: true,
    follow: true,
    includeInSitemap: true,
    changefreq: 'monthly',
    priority: 0.7,
  },
  {
    id: 'seo-pricing',
    pathPattern: '/pricing',
    labelAr: 'الأسعار والباقات',
    index: true,
    follow: true,
    includeInSitemap: true,
    changefreq: 'weekly',
    priority: 0.9,
  },
  {
    id: 'seo-faq',
    pathPattern: '/faq',
    labelAr: 'الأسئلة الشائعة',
    index: true,
    follow: true,
    includeInSitemap: true,
    changefreq: 'monthly',
    priority: 0.7,
  },
  {
    id: 'seo-blog',
    pathPattern: '/blog',
    labelAr: 'المدونة والمقالات',
    index: true,
    follow: true,
    includeInSitemap: true,
    changefreq: 'daily',
    priority: 0.8,
  },
  {
    id: 'seo-catalog',
    pathPattern: '/catalog',
    labelAr: 'الكتالوج والمنتجات',
    index: true,
    follow: true,
    includeInSitemap: true,
    changefreq: 'daily',
    priority: 0.9,
  },
  {
    id: 'seo-login',
    pathPattern: '/login',
    labelAr: 'تسجيل الدخول',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-register',
    pathPattern: '/register',
    labelAr: 'إنشاء حساب',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-forgot-password',
    pathPattern: '/forgot-password',
    labelAr: 'استعادة كلمة المرور',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-reset-password',
    pathPattern: '/reset-password',
    labelAr: 'إعادة تعيين كلمة المرور',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-otp',
    pathPattern: '/otp',
    labelAr: 'التحقق برمز OTP',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-2fa',
    pathPattern: '/2fa',
    labelAr: 'المصادقة الثنائية',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-admin',
    pathPattern: '/admin',
    labelAr: 'لوحة الإدارة',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-dashboard',
    pathPattern: '/dashboard',
    labelAr: 'لوحة التحكم',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-staff',
    pathPattern: '/staff',
    labelAr: 'بوابة الموظفين',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-client',
    pathPattern: '/client',
    labelAr: 'بوابة العملاء',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-api',
    pathPattern: '/api',
    labelAr: 'نقاط نهاية API',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-checkout',
    pathPattern: '/checkout',
    labelAr: 'إتمام الطلب',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-payments',
    pathPattern: '/payments',
    labelAr: 'المدفوعات',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-search',
    pathPattern: '/search',
    labelAr: 'نتائج البحث الداخلي',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
  {
    id: 'seo-file-vault',
    pathPattern: '/files/vault',
    labelAr: 'خزينة الملفات المحمية',
    index: false,
    follow: false,
    includeInSitemap: false,
    changefreq: 'never',
    priority: 0.0,
  },
];

export function normalizeCanonicalBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return 'https://example.com';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function normalizePathname(pathname: string): string {
  const clean = (pathname || '/').split('?')[0]?.split('#')[0]?.trim() || '/';
  const withLeadingSlash = clean.startsWith('/') ? clean : `/${clean}`;
  if (withLeadingSlash.length > 1) {
    return withLeadingSlash.replace(/\/+$/, '');
  }
  return '/';
}

export function buildAbsoluteUrl(baseUrl: string, targetPath: string): string {
  const cleanBase = normalizeCanonicalBaseUrl(baseUrl);
  if (/^https?:\/\//i.test(targetPath)) return targetPath;
  const cleanPath = normalizePathname(targetPath);
  return cleanPath === '/' ? `${cleanBase}/` : `${cleanBase}${cleanPath}`;
}

export function resolveSeoRuleForPath(
  pathname: string,
  rules: ReadonlyArray<SeoPageRule>,
): SeoPageRule | null {
  const normalized = normalizePathname(pathname).toLowerCase();

  let exactMatch: SeoPageRule | null = null;
  let bestPrefixMatch: SeoPageRule | null = null;
  let bestPrefixLen = -1;

  for (const rule of rules) {
    const pattern = normalizePathname(rule.pathPattern).toLowerCase();
    if (pattern === normalized) {
      exactMatch = rule;
      break;
    }
    if (pattern !== '/' && normalized.startsWith(`${pattern}/`) && pattern.length > bestPrefixLen) {
      bestPrefixMatch = rule;
      bestPrefixLen = pattern.length;
    }
  }

  return exactMatch ?? bestPrefixMatch;
}

export function buildPageTitle(
  pageTitle: string | undefined,
  config: SeoGlobalConfig,
): string {
  const trimmedTitle = pageTitle?.trim();
  if (!trimmedTitle) {
    return config.defaultTitle;
  }
  const resolvedTemplate = config.titleTemplate.replace(
    /\{\{\s*site_name\s*\}\}/g,
    config.siteName,
  );
  if (resolvedTemplate.includes('%s')) {
    return resolvedTemplate.replace('%s', trimmedTitle);
  }
  return `${trimmedTitle} | ${config.siteName}`;
}

export function buildDefaultHreflangAlternates(
  pathname: string,
  config: SeoGlobalConfig,
): ReadonlyArray<SeoHreflangAlternate> {
  if (!config.enableHreflang || config.supportedLocales.length === 0) {
    return [];
  }
  const cleanPath = normalizePathname(pathname);
  const alternates: SeoHreflangAlternate[] = config.supportedLocales.map((locale) => {
    const localizedPath =
      locale === config.defaultLocale
        ? cleanPath
        : cleanPath === '/'
          ? `/${locale}`
          : `/${locale}${cleanPath}`;
    return {
      hreflang: locale,
      href: buildAbsoluteUrl(config.canonicalBaseUrl, localizedPath),
    };
  });

  alternates.push({
    hreflang: 'x-default',
    href: buildAbsoluteUrl(config.canonicalBaseUrl, cleanPath),
  });

  return alternates;
}

export function resolveSeoMetaForPath(params: {
  readonly pathname: string;
  readonly config: SeoGlobalConfig;
  readonly rules: ReadonlyArray<SeoPageRule>;
  readonly overrideTitle?: string;
  readonly overrideDescription?: string;
  readonly overrideOgImage?: string;
  readonly overrideCanonicalUrl?: string;
  readonly overrideIndex?: boolean;
  readonly overrideFollow?: boolean;
}): ResolvedSeoMeta {
  const rule = resolveSeoRuleForPath(params.pathname, params.rules);
  const index = params.overrideIndex ?? rule?.index ?? true;
  const follow = params.overrideFollow ?? rule?.follow ?? true;

  const title = buildPageTitle(params.overrideTitle ?? rule?.customTitle, params.config);
  const description = (
    params.overrideDescription ??
    rule?.customDescription ??
    params.config.defaultDescription
  ).trim();
  const canonicalUrl =
    params.overrideCanonicalUrl ??
    rule?.canonicalUrl ??
    buildAbsoluteUrl(params.config.canonicalBaseUrl, params.pathname);
  const rawOgImage = params.overrideOgImage ?? rule?.ogImage ?? params.config.defaultOgImage;
  const ogImage = buildAbsoluteUrl(params.config.canonicalBaseUrl, rawOgImage);

  const hreflangAlternates =
    rule?.hreflangAlternates && rule.hreflangAlternates.length > 0
      ? rule.hreflangAlternates
      : index
        ? buildDefaultHreflangAlternates(params.pathname, params.config)
        : [];

  return {
    title,
    description,
    robotsDirective: `${index ? 'index' : 'noindex'}, ${follow ? 'follow' : 'nofollow'}`,
    index,
    follow,
    canonicalUrl,
    ogImage,
    hreflangAlternates,
    matchedRule: rule,
  };
}
