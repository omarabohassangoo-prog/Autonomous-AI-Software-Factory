import type {
  BreakpointTarget,
  IsoDateString,
  Nullable,
} from '../../types/common.types.js';
import type { ConsentDecision } from '../../types/session-cookie.types.js';
import { isCategoryAllowed } from '../../security/cookie-consent.js';

export type AdPlacementZone =
  | 'header_top'
  | 'sidebar_right'
  | 'sidebar_left'
  | 'in_article'
  | 'between_list_items'
  | 'footer_bottom'
  | 'sticky_mobile';

export type AdFormat = 'auto' | 'rectangle' | 'horizontal' | 'vertical' | 'fluid';

export interface AdSlotConfig {
  readonly id: string;
  readonly nameAr: string;
  readonly zone: AdPlacementZone;
  readonly slotId: string;
  readonly format: AdFormat;
  readonly fullWidthResponsive: boolean;
  readonly enabled: boolean;
  readonly visibleBreakpoints: ReadonlyArray<BreakpointTarget>;
  readonly excludedRoutePrefixes: ReadonlyArray<string>;
  readonly excludedRoles: ReadonlyArray<string>;
  readonly updatedAt: IsoDateString;
}

export interface AdSenseConfig {
  readonly enabled: boolean;
  readonly publisherId: string;
  readonly autoAdsEnabled: boolean;
  readonly testMode: boolean;
  readonly requireMarketingConsent: boolean;
  readonly globalExcludedRoutes: ReadonlyArray<string>;
  readonly globalExcludedRoles: ReadonlyArray<string>;
  readonly sellerDomain: string;
  readonly adsTxtExtraLines: ReadonlyArray<string>;
  readonly updatedAt: IsoDateString;
}

export const PUBLISHER_ID_REGEX = /^ca-pub-\d{16}$/;
export const AD_SLOT_ID_REGEX = /^\d{6,16}$/;

export function isValidPublisherId(publisherId: string): boolean {
  return PUBLISHER_ID_REGEX.test(publisherId.trim());
}

export function extractNumericPublisherId(publisherId: string): Nullable<string> {
  const trimmed = publisherId.trim();
  if (!isValidPublisherId(trimmed)) return null;
  return trimmed.replace(/^ca-/, '');
}

export const DEFAULT_EXCLUDED_AD_ROUTES: ReadonlyArray<string> = [
  '/admin',
  '/dashboard',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/otp',
  '/2fa',
  '/checkout',
  '/payments',
  '/client',
  '/api',
  '/files/vault',
];

export const DEFAULT_EXCLUDED_AD_ROLES: ReadonlyArray<string> = [
  'super_admin',
  'admin',
  'staff',
  'paid_subscriber',
];

export const AD_PLACEMENT_ZONE_LABELS_AR: Readonly<Record<AdPlacementZone, string>> = {
  header_top: 'أعلى الترويسة',
  sidebar_right: 'الشريط الجانبي الأيمن',
  sidebar_left: 'الشريط الجانبي الأيسر',
  in_article: 'داخل المقال والمحتوى',
  between_list_items: 'بين عناصر القوائم',
  footer_bottom: 'أسفل التذييل',
  sticky_mobile: 'شريط مثبت للجوال',
};

export const AD_FORMAT_LABELS_AR: Readonly<Record<AdFormat, string>> = {
  auto: 'تلقائي متجاوب',
  rectangle: 'مستطيل (300×250)',
  horizontal: 'أفقي عريض',
  vertical: 'عمودي',
  fluid: 'مرن داخل المقال',
};

export const DEFAULT_ADSENSE_CONFIG: AdSenseConfig = {
  enabled: false,
  publisherId: '',
  autoAdsEnabled: false,
  testMode: true,
  requireMarketingConsent: true,
  globalExcludedRoutes: DEFAULT_EXCLUDED_AD_ROUTES,
  globalExcludedRoles: DEFAULT_EXCLUDED_AD_ROLES,
  sellerDomain: 'google.com',
  adsTxtExtraLines: [],
  updatedAt: '2026-12-20T00:00:00.000Z',
};

export const DEFAULT_AD_SLOTS: ReadonlyArray<AdSlotConfig> = [
  {
    id: 'slot_header_top',
    nameAr: 'إعلان أعلى الصفحة الرئيسية',
    zone: 'header_top',
    slotId: '1000000001',
    format: 'horizontal',
    fullWidthResponsive: true,
    enabled: true,
    visibleBreakpoints: ['TABLET_768', 'DESKTOP_1280'],
    excludedRoutePrefixes: DEFAULT_EXCLUDED_AD_ROUTES,
    excludedRoles: DEFAULT_EXCLUDED_AD_ROLES,
    updatedAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'slot_in_article',
    nameAr: 'إعلان داخل المحتوى والمقالات',
    zone: 'in_article',
    slotId: '1000000002',
    format: 'fluid',
    fullWidthResponsive: true,
    enabled: true,
    visibleBreakpoints: ['PHONE_320', 'TABLET_768', 'DESKTOP_1280'],
    excludedRoutePrefixes: DEFAULT_EXCLUDED_AD_ROUTES,
    excludedRoles: DEFAULT_EXCLUDED_AD_ROLES,
    updatedAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'slot_sidebar_left',
    nameAr: 'إعلان الشريط الجانبي (سطح المكتب)',
    zone: 'sidebar_left',
    slotId: '1000000003',
    format: 'vertical',
    fullWidthResponsive: false,
    enabled: true,
    visibleBreakpoints: ['DESKTOP_1280'],
    excludedRoutePrefixes: DEFAULT_EXCLUDED_AD_ROUTES,
    excludedRoles: DEFAULT_EXCLUDED_AD_ROLES,
    updatedAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'slot_sticky_mobile',
    nameAr: 'إعلان مثبت أسفل الجوال',
    zone: 'sticky_mobile',
    slotId: '1000000004',
    format: 'horizontal',
    fullWidthResponsive: true,
    enabled: false,
    visibleBreakpoints: ['PHONE_320'],
    excludedRoutePrefixes: DEFAULT_EXCLUDED_AD_ROUTES,
    excludedRoles: DEFAULT_EXCLUDED_AD_ROLES,
    updatedAt: '2026-12-20T00:00:00.000Z',
  },
];

export interface AdDisplayCheckInput {
  readonly config: AdSenseConfig;
  readonly slot?: AdSlotConfig;
  readonly pathname: string;
  readonly userRole?: Nullable<string>;
  readonly consent: ConsentDecision | null;
}

export function isRouteExcludedFromAds(
  pathname: string,
  prefixes: ReadonlyArray<string>,
): boolean {
  const normalized = (pathname || '/').trim().toLowerCase();
  return prefixes.some((prefix) => {
    const clean = prefix.trim().toLowerCase();
    if (!clean) return false;
    return normalized === clean || normalized.startsWith(clean.endsWith('/') ? clean : `${clean}/`);
  });
}

export function shouldDisplayAdSense(input: AdDisplayCheckInput): {
  readonly allowed: boolean;
  readonly reason: string;
} {
  if (!input.config.enabled) return { allowed: false, reason: 'ADSENSE_DISABLED' };
  if (!input.config.testMode && !isValidPublisherId(input.config.publisherId)) {
    return { allowed: false, reason: 'INVALID_PUBLISHER_ID' };
  }
  if (input.config.requireMarketingConsent && !isCategoryAllowed(input.consent, 'marketing')) {
    return { allowed: false, reason: 'MARKETING_CONSENT_REQUIRED' };
  }
  if (isRouteExcludedFromAds(input.pathname, input.config.globalExcludedRoutes)) {
    return { allowed: false, reason: 'ROUTE_EXCLUDED_GLOBALLY' };
  }
  const role = input.userRole?.trim().toLowerCase() ?? '';
  if (role && input.config.globalExcludedRoles.map((r) => r.toLowerCase()).includes(role)) {
    return { allowed: false, reason: 'ROLE_EXCLUDED_GLOBALLY' };
  }
  if (input.slot) {
    if (!input.slot.enabled) return { allowed: false, reason: 'SLOT_DISABLED' };
    if (isRouteExcludedFromAds(input.pathname, input.slot.excludedRoutePrefixes)) {
      return { allowed: false, reason: 'ROUTE_EXCLUDED_SLOT' };
    }
    if (role && input.slot.excludedRoles.map((r) => r.toLowerCase()).includes(role)) {
      return { allowed: false, reason: 'ROLE_EXCLUDED_SLOT' };
    }
  }
  return { allowed: true, reason: 'ALLOWED' };
}
