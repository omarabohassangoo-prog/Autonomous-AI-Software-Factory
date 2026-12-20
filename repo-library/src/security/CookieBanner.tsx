import { useEffect, useState } from 'react';
import type { ConsentDecision, CookieCategory } from '../types/session-cookie.types.js';
import { CURRENT_COOKIE_POLICY_VERSION, DEFAULT_COOKIE_CATALOG, createConsentDecision, needsConsentRePrompt, persistConsent, readStoredConsent } from './cookie-consent.js';

export interface CookieBannerProps {
  policyVersion?: string;
  privacyPolicyHref?: string;
  cookiePolicyHref?: string;
  forceOpen?: boolean;
  onDecisionChange?: (decision: ConsentDecision) => void;
}

const LABELS: Readonly<Record<CookieCategory, { title: string; description: string; locked?: boolean }>> = {
  strictly_necessary: { title: 'ملفات ضرورية للتشغيل', description: 'مطلوبة للجلسة والأمان ولا يمكن تعطيلها.', locked: true },
  functional: { title: 'ملفات وظيفية', description: 'تحفظ اللغة والمظهر المرئي.' },
  analytics: { title: 'ملفات قياس الأداء', description: 'إحصاءات أداء مجمعة دون تتبع شخصي.' },
  marketing: { title: 'ملفات تسويقية', description: 'تُفعّل فقط بعد موافقتك الصريحة.' },
};

export function CookieBanner({ policyVersion = CURRENT_COOKIE_POLICY_VERSION, privacyPolicyHref = '/privacy', cookiePolicyHref = '/cookies', forceOpen = false, onDecisionChange }: CookieBannerProps) {
  const [visible, setVisible] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [functional, setFunctional] = useState(true);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const stored = readStoredConsent();
    if (stored) {
      setFunctional(stored.categories.functional);
      setAnalytics(stored.categories.analytics);
      setMarketing(stored.categories.marketing);
    }
    if (forceOpen || needsConsentRePrompt(stored, policyVersion)) setVisible(true);
  }, [forceOpen, policyVersion]);

  const commit = (next: { functional: boolean; analytics: boolean; marketing: boolean }, source: ConsentDecision['source']) => {
    const decision = createConsentDecision({ ...next, source, policyVersion, userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'browser' });
    persistConsent(decision);
    setVisible(false);
    setCustomizing(false);
    onDecisionChange?.(decision);
  };

  if (!visible) return null;

  return (
    <div dir="rtl" role="dialog" aria-modal="false" aria-label="إدارة ملفات تعريف الارتباط" className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-300 bg-white p-4 text-slate-900 shadow-2xl sm:p-6">
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-1">
            <h2 className="text-base font-bold">خصوصيتك وملفات تعريف الارتباط (إصدار {policyVersion})</h2>
            <p className="text-sm leading-7 text-slate-600">
              لا تُفعّل الملفات الاختيارية إلا بموافقتك. راجع <a href={cookiePolicyHref} className="font-semibold text-indigo-700 underline">سياسة الكوكيز</a> و <a href={privacyPolicyHref} className="font-semibold text-indigo-700 underline">سياسة الخصوصية</a>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => commit({ functional: true, analytics: true, marketing: true }, 'BANNER_ACCEPT_ALL')} className="min-h-[44px] rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white">قبول الكل</button>
            <button type="button" onClick={() => commit({ functional: false, analytics: false, marketing: false }, 'BANNER_REJECT_OPTIONAL')} className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800">رفض الاختيارية</button>
            <button type="button" onClick={() => setCustomizing((v) => !v)} className="min-h-[44px] rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-800">{customizing ? 'إخفاء' : 'تخصيص'}</button>
          </div>
        </div>
        {customizing && (
          <div className="grid gap-3 border-t border-slate-200 pt-4 md:grid-cols-2">
            {(Object.keys(LABELS) as CookieCategory[]).map((cat) => {
              const info = LABELS[cat];
              const checked = cat === 'strictly_necessary' ? true : cat === 'functional' ? functional : cat === 'analytics' ? analytics : marketing;
              return (
                <label key={cat} className="flex items-start justify-between gap-3 border border-slate-200 p-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{info.title}</p>
                    <p className="text-slate-600">{info.description}</p>
                    <p className="font-mono text-[10px] text-slate-400" dir="ltr">{DEFAULT_COOKIE_CATALOG.filter((c) => c.category === cat).map((c) => c.name).join(', ')}</p>
                  </div>
                  <input type="checkbox" checked={checked} disabled={Boolean(info.locked)} onChange={() => { if (cat === 'functional') setFunctional((v) => !v); if (cat === 'analytics') setAnalytics((v) => !v); if (cat === 'marketing') setMarketing((v) => !v); }} className="mt-1 h-4 w-4 accent-indigo-700" />
                </label>
              );
            })}
            <div className="flex justify-end md:col-span-2">
              <button type="button" onClick={() => commit({ functional, analytics, marketing }, 'CUSTOM_PREFS')} className="min-h-[44px] rounded-lg bg-emerald-700 px-6 py-2 text-xs font-semibold text-white">حفظ تفضيلاتي</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
