/**
 * Arabic RTL Admin Panel for Google Analytics (GA4) settings,
 * Measurement ID validation, Consent Mode v2 simulator, and route exclusions.
 */
import React, { useMemo, useState } from 'react';
import type { ConsentDecision } from '../../../types/session-cookie.types.js';
import type { AnalyticsConfig } from '../../../services/growth/analytics.config.js';
import {
  buildConsentModeV2State,
  DEFAULT_ANALYTICS_CONFIG,
  DEFAULT_EXCLUDED_ANALYTICS_ROUTES,
  isValidMeasurementId,
} from '../../../services/growth/analytics.config.js';

export interface AnalyticsSettingsProps {
  readonly initialConfig?: AnalyticsConfig;
  readonly onSave?: (config: AnalyticsConfig) => void | Promise<void>;
}

const CONSENT_SIGNAL_LABELS_AR: Readonly<Record<string, string>> = {
  analytics_storage: 'تخزين التحليلات (analytics_storage)',
  ad_storage: 'تخزين الإعلانات (ad_storage)',
  ad_user_data: 'بيانات مستخدم الإعلانات (ad_user_data)',
  ad_personalization: 'تخصيص الإعلانات (ad_personalization)',
};

function parseLines(raw: string): ReadonlyArray<string> {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export const AnalyticsSettings: React.FC<AnalyticsSettingsProps> = ({
  initialConfig = DEFAULT_ANALYTICS_CONFIG,
  onSave,
}) => {
  const [config, setConfig] = useState<AnalyticsConfig>(initialConfig);
  const [excludedRoutesText, setExcludedRoutesText] = useState<string>(
    initialConfig.excludedRoutePrefixes.join('\n'),
  );
  const [simAnalyticsAllowed, setSimAnalyticsAllowed] = useState<boolean>(false);
  const [simMarketingAllowed, setSimMarketingAllowed] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    readonly kind: 'success' | 'error';
    readonly text: string;
  } | null>(null);

  const normalizedConfig = useMemo<AnalyticsConfig>(
    () => ({
      ...config,
      measurementId: config.measurementId.trim().toUpperCase(),
      excludedRoutePrefixes: parseLines(excludedRoutesText),
    }),
    [config, excludedRoutesText],
  );

  const measurementIdValid =
    !normalizedConfig.measurementId || isValidMeasurementId(normalizedConfig.measurementId);

  const simulatedDecision = useMemo<ConsentDecision>(
    () => ({
      policyVersion: '1.0',
      decidedAt: new Date().toISOString(),
      source: 'CUSTOM_PREFS',
      userAgentHash: 'simulator',
      categories: {
        strictly_necessary: true,
        functional: true,
        analytics: simAnalyticsAllowed,
        marketing: simMarketingAllowed,
      },
    }),
    [simAnalyticsAllowed, simMarketingAllowed],
  );

  const simulatedConsentState = useMemo(
    () => buildConsentModeV2State(simulatedDecision),
    [simulatedDecision],
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setStatusMessage(null);

    if (normalizedConfig.enabled && !isValidMeasurementId(normalizedConfig.measurementId)) {
      setStatusMessage({
        kind: 'error',
        text: 'يرجى إدخال معرّف قياس GA4 صالح بصيغة G-XXXXXXXXXX قبل تفعيل التتبع.',
      });
      return;
    }

    const payload: AnalyticsConfig = {
      ...normalizedConfig,
      updatedAt: new Date().toISOString(),
    };

    try {
      setSaving(true);
      await onSave?.(payload);
      setConfig(payload);
      setStatusMessage({
        kind: 'success',
        text: 'تم حفظ إعدادات Google Analytics (GA4) بنجاح.',
      });
    } catch {
      setStatusMessage({ kind: 'error', text: 'حدث خطأ أثناء حفظ إعدادات التحليلات.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form dir="rtl" onSubmit={handleSubmit} className="w-full space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-[var(--color-text)]">
          إعدادات تحليل الزوار (Google Analytics GA4)
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          التحكم في معرّف القياس، إخفاء عنوان IP، وضع التصحيح، التكامل الصارم مع Consent Mode v2،
          واستثناءات المسارات الحساسة.
        </p>
      </header>

      {statusMessage && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            statusMessage.kind === 'success'
              ? 'border-[var(--color-primary)] bg-[var(--color-surface-alt)] text-[var(--color-text)]'
              : 'border-red-500/40 bg-red-500/10 text-red-600'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 md:grid-cols-2">
        <div className="space-y-1.5 md:col-span-2">
          <label
            htmlFor="ga4-measurement-id"
            className="block text-sm font-semibold text-[var(--color-text)]"
          >
            معرّف القياس (GA4 Measurement ID)
          </label>
          <input
            id="ga4-measurement-id"
            dir="ltr"
            type="text"
            value={config.measurementId}
            onChange={(e) => setConfig((prev) => ({ ...prev, measurementId: e.target.value }))}
            placeholder="G-XXXXXXXXXX"
            className={`w-full max-w-md rounded-lg border bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)] ${
              measurementIdValid ? 'border-[var(--color-border)]' : 'border-red-500'
            }`}
          />
          {!measurementIdValid && (
            <p className="text-xs text-red-600">
              صيغة غير صالحة. يجب أن تبدأ بـ G- متبوعة بـ 6 إلى 12 حرفاً أو رقماً إنجليزياً كبيراً.
            </p>
          )}
        </div>

        <label className="flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => setConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
            className="mt-1 h-4 w-4 rounded border-[var(--color-border)]"
          />
          <span>
            <span className="block text-sm font-semibold text-[var(--color-text)]">
              تفعيل تتبع GA4 عالمياً
            </span>
            <span className="block text-xs text-[var(--color-text-muted)]">
              تفعيل تتبع مشاهدات الصفحات والأحداث المخصصة في مسارات SPA.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
          <input
            type="checkbox"
            checked={config.consentModeV2Enabled}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, consentModeV2Enabled: e.target.checked }))
            }
            className="mt-1 h-4 w-4 rounded border-[var(--color-border)]"
          />
          <span>
            <span className="block text-sm font-semibold text-[var(--color-text)]">
              تفعيل Consent Mode v2 الصارم
            </span>
            <span className="block text-xs text-[var(--color-text-muted)]">
              يرسل إشارات الموافقة الافتراضية قبل تحميل سكربت Google Analytics.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
          <input
            type="checkbox"
            checked={config.anonymizeIp}
            onChange={(e) => setConfig((prev) => ({ ...prev, anonymizeIp: e.target.checked }))}
            className="mt-1 h-4 w-4 rounded border-[var(--color-border)]"
          />
          <span>
            <span className="block text-sm font-semibold text-[var(--color-text)]">
              إخفاء هوية عنوان IP (Anonymize IP)
            </span>
            <span className="block text-xs text-[var(--color-text-muted)]">
              موصى به لتعزيز الخصوصية والامتثال للوائح حماية البيانات.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
          <input
            type="checkbox"
            checked={config.debugMode}
            onChange={(e) => setConfig((prev) => ({ ...prev, debugMode: e.target.checked }))}
            className="mt-1 h-4 w-4 rounded border-[var(--color-border)]"
          />
          <span>
            <span className="block text-sm font-semibold text-[var(--color-text)]">
              وضع التصحيح (DebugView Mode)
            </span>
            <span className="block text-xs text-[var(--color-text-muted)]">
              يضيف debug_mode: true للأحداث لفحصها داخل لوحة DebugView.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4 md:col-span-2">
          <input
            type="checkbox"
            checked={config.trackAdminRoutes}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, trackAdminRoutes: e.target.checked }))
            }
            className="mt-1 h-4 w-4 rounded border-[var(--color-border)]"
          />
          <span>
            <span className="block text-sm font-semibold text-[var(--color-text)]">
              السماح بتتبع مسارات لوحة الإدارة (/admin)
            </span>
            <span className="block text-xs text-[var(--color-text-muted)]">
              معطّل افتراضياً لمنع إرسال نشاطات المسؤولين الداخلية إلى تقارير الزوار.
            </span>
          </span>
        </label>
      </section>

      <section className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[var(--color-text)]">
            محاكي إشارات Consent Mode v2
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            اختبر كيف تنعكس خيارات الزائر في شريط الموافقة (CMP) على إشارات GA4 المرسلة.
          </p>
        </div>

        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm font-medium text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={simAnalyticsAllowed}
              onChange={(e) => setSimAnalyticsAllowed(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--color-border)]"
            />
            <span>موافقة فئة التحليلات (analytics)</span>
          </label>
          <label className="flex items-center gap-2 text-sm font-medium text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={simMarketingAllowed}
              onChange={(e) => setSimMarketingAllowed(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--color-border)]"
            />
            <span>موافقة فئة التسويق (marketing)</span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(simulatedConsentState).map(([signal, state]) => (
            <div
              key={signal}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3"
            >
              <p className="text-xs text-[var(--color-text-muted)]">
                {CONSENT_SIGNAL_LABELS_AR[signal] ?? signal}
              </p>
              <p
                dir="ltr"
                className={`mt-1 text-end font-mono text-xs font-bold ${
                  state === 'granted' ? 'text-[var(--color-primary)]' : 'text-red-600'
                }`}
              >
                {state}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="ga4-excluded-routes"
            className="text-sm font-semibold text-[var(--color-text)]"
          >
            بادئات المسارات المستثناة من التتبع
          </label>
          <button
            type="button"
            onClick={() => setExcludedRoutesText(DEFAULT_EXCLUDED_ANALYTICS_ROUTES.join('\n'))}
            className="text-xs font-medium text-[var(--color-primary)] hover:underline"
          >
            استعادة الافتراضي
          </button>
        </div>
        <textarea
          id="ga4-excluded-routes"
          dir="ltr"
          rows={5}
          value={excludedRoutesText}
          onChange={(e) => setExcludedRoutesText(e.target.value)}
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
        />
        <p className="text-xs text-[var(--color-text-muted)]">
          مسار واحد في كل سطر؛ لا تُرسل مشاهدات الصفحات أو الأحداث من هذه المسارات الحساسة.
        </p>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-[var(--color-text-muted)]">
          آخر تحديث: <span dir="ltr">{config.updatedAt}</span>
        </span>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {saving ? 'جارٍ الحفظ...' : 'حفظ إعدادات GA4'}
        </button>
      </div>
    </form>
  );
};
