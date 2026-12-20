import type { ConsentDecision, CookieCategory, CookieDefinition, CookieOptions } from '../types/session-cookie.types.js';
import { nowIso, sha256Hex } from '../core/helper.js';

export const CONSENT_STORAGE_KEY = 'factory_cmp_consent_v1';
export const CONSENT_COOKIE_NAME = 'cmp_consent';
export const CURRENT_COOKIE_POLICY_VERSION = '1.0.0';

export const DEFAULT_COOKIE_CATALOG: ReadonlyArray<CookieDefinition> = [
  { name: 'sid', category: 'strictly_necessary', purposeAr: 'حفظ جلسة تسجيل الدخول وتأمين التنقل.', purposeEn: 'Session token.', options: { httpOnly: true, secure: true, sameSite: 'Lax', path: '/', maxAgeSeconds: 86_400 } },
  { name: 'csrf_token', category: 'strictly_necessary', purposeAr: 'حماية النماذج والعمليات ضد CSRF.', purposeEn: 'CSRF guard.', options: { httpOnly: false, secure: true, sameSite: 'Strict', path: '/', maxAgeSeconds: 86_400 } },
  { name: 'ui_prefs', category: 'functional', purposeAr: 'تذكر اللغة المختارة والنمط المرئي.', purposeEn: 'UI preferences.', options: { httpOnly: false, secure: true, sameSite: 'Lax', path: '/', maxAgeSeconds: 15_552_000 } },
  { name: 'perf_metrics', category: 'analytics', purposeAr: 'قياس سرعة تحميل الصفحات دون تتبع شخصي.', purposeEn: 'Performance metrics.', options: { httpOnly: true, secure: true, sameSite: 'Lax', path: '/', maxAgeSeconds: 7_776_000 } },
  { name: 'campaign_ref', category: 'marketing', purposeAr: 'قياس فاعلية الحملات بموافقة المستخدم.', purposeEn: 'Campaign attribution.', options: { httpOnly: true, secure: true, sameSite: 'Lax', path: '/', maxAgeSeconds: 2_592_000 } },
];

export function serializeCookie(name: string, value: string, options: CookieOptions): string {
  const parts: string[] = [`${name.trim()}=${encodeURIComponent(value)}`, `Path=${options.path || '/'}`];
  if (options.domain) parts.push(`Domain=${options.domain}`);
  if (options.maxAgeSeconds !== undefined) parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`);
  if (options.expiresAt) parts.push(`Expires=${new Date(options.expiresAt).toUTCString()}`);
  parts.push(`SameSite=${options.sameSite}`);
  if (options.secure || options.sameSite === 'None') parts.push('Secure');
  if (options.httpOnly) parts.push('HttpOnly');
  return parts.join('; ');
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header?.trim()) return cookies;
  for (const seg of header.split(';')) {
    const idx = seg.indexOf('=');
    if (idx <= 0) continue;
    const key = seg.slice(0, idx).trim();
    const raw = seg.slice(idx + 1).trim();
    try { cookies[key] = decodeURIComponent(raw); } catch { cookies[key] = raw; }
  }
  return cookies;
}

export function createConsentDecision(input: { functional: boolean; analytics: boolean; marketing: boolean; source: ConsentDecision['source']; userAgent?: string; policyVersion?: string }): ConsentDecision {
  return {
    policyVersion: input.policyVersion ?? CURRENT_COOKIE_POLICY_VERSION,
    categories: { strictly_necessary: true, functional: input.functional, analytics: input.analytics, marketing: input.marketing },
    decidedAt: nowIso(),
    source: input.source,
    userAgentHash: sha256Hex(input.userAgent ?? 'browser'),
  };
}

export function isCategoryAllowed(decision: ConsentDecision | null, category: CookieCategory): boolean {
  if (category === 'strictly_necessary') return true;
  return decision?.categories[category] === true;
}

export function needsConsentRePrompt(decision: ConsentDecision | null, expectedVersion = CURRENT_COOKIE_POLICY_VERSION): boolean {
  return !decision || decision.policyVersion !== expectedVersion;
}

export function readStoredConsent(): ConsentDecision | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ConsentDecision>;
    if (!parsed.policyVersion || !parsed.categories || typeof parsed.decidedAt !== 'string') return null;
    return { policyVersion: parsed.policyVersion, categories: { strictly_necessary: true, functional: Boolean(parsed.categories.functional), analytics: Boolean(parsed.categories.analytics), marketing: Boolean(parsed.categories.marketing) }, decidedAt: parsed.decidedAt, source: parsed.source ?? 'CUSTOM_PREFS', userAgentHash: parsed.userAgentHash ?? 'client' };
  } catch { return null; }
}

export function persistConsent(decision: ConsentDecision): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(decision));
    const encoded = encodeURIComponent(JSON.stringify({ v: decision.policyVersion, f: decision.categories.functional ? 1 : 0, a: decision.categories.analytics ? 1 : 0, m: decision.categories.marketing ? 1 : 0 }));
    document.cookie = `${CONSENT_COOKIE_NAME}=${encoded}; Path=/; Max-Age=15552000; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`;
  } catch { /* ignore restricted storage */ }
}

export function clearStoredConsent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CONSENT_STORAGE_KEY);
    document.cookie = `${CONSENT_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
  } catch { /* ignore restricted storage */ }
}
