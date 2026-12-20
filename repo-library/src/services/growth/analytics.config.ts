import type { IsoDateString } from '../../types/common.types.js';
import type { ConsentDecision } from '../../types/session-cookie.types.js';
import { isCategoryAllowed } from '../../security/cookie-consent.js';

export type ConsentGrantState = 'granted' | 'denied';

export interface Ga4ConsentModeV2State {
  readonly analytics_storage: ConsentGrantState;
  readonly ad_storage: ConsentGrantState;
  readonly ad_user_data: ConsentGrantState;
  readonly ad_personalization: ConsentGrantState;
}

export interface AnalyticsConfig {
  readonly enabled: boolean;
  readonly measurementId: string;
  readonly anonymizeIp: boolean;
  readonly debugMode: boolean;
  readonly trackAdminRoutes: boolean;
  readonly excludedRoutePrefixes: ReadonlyArray<string>;
  readonly consentModeV2Enabled: boolean;
  readonly updatedAt: IsoDateString;
}

export const GA4_MEASUREMENT_ID_REGEX = /^G-[A-Z0-9]{6,12}$/;

export function isValidMeasurementId(id: string): boolean {
  return GA4_MEASUREMENT_ID_REGEX.test(id.trim());
}

export const DEFAULT_EXCLUDED_ANALYTICS_ROUTES: ReadonlyArray<string> = [
  '/admin',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/otp',
  '/2fa',
  '/checkout/callback',
  '/payments/webhook',
  '/api',
];

export const DEFAULT_ANALYTICS_CONFIG: AnalyticsConfig = {
  enabled: false,
  measurementId: '',
  anonymizeIp: true,
  debugMode: false,
  trackAdminRoutes: false,
  excludedRoutePrefixes: DEFAULT_EXCLUDED_ANALYTICS_ROUTES,
  consentModeV2Enabled: true,
  updatedAt: '2026-12-20T00:00:00.000Z',
};

export function buildConsentModeV2State(
  decision: ConsentDecision | null,
): Ga4ConsentModeV2State {
  const analyticsAllowed = isCategoryAllowed(decision, 'analytics');
  const marketingAllowed = isCategoryAllowed(decision, 'marketing');

  return {
    analytics_storage: analyticsAllowed ? 'granted' : 'denied',
    ad_storage: marketingAllowed ? 'granted' : 'denied',
    ad_user_data: marketingAllowed ? 'granted' : 'denied',
    ad_personalization: marketingAllowed ? 'granted' : 'denied',
  };
}

export function isRouteExcludedFromAnalytics(
  pathname: string,
  config: AnalyticsConfig,
): boolean {
  const normalized = (pathname || '/').trim().toLowerCase();
  if (config.trackAdminRoutes && normalized.startsWith('/admin')) {
    return false;
  }
  return config.excludedRoutePrefixes.some((prefix) => {
    const clean = prefix.trim().toLowerCase();
    if (!clean) return false;
    return normalized === clean || normalized.startsWith(clean.endsWith('/') ? clean : `${clean}/`);
  });
}
