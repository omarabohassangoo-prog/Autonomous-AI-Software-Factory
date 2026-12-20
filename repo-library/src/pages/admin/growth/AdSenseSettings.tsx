/**
 * Arabic RTL Admin Panel for Google AdSense global settings,
 * Publisher ID validation, CMP consent gating, exclusions, and live /ads.txt preview.
 */
import React, { useMemo, useState } from 'react';
import type { AdSenseConfig } from '../../../services/growth/adsense.config.js';
import {
  DEFAULT_ADSENSE_CONFIG,
  DEFAULT_EXCLUDED_AD_ROLES,
  DEFAULT_EXCLUDED_AD_ROUTES,
  isValidPublisherId,
} from '../../../services/growth/adsense.config.js';
import { generateAdsTxt } from '../../../services/growth/ads-txt.generator.js';

export interface AdSenseSettingsProps {
  readonly initialConfig?: AdSenseConfig;
  readonly onSave?: (config: AdSenseConfig) => void | Promise<void>;
}

function parseLines(raw: string): ReadonlyArray<string> {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export const AdSenseSettings: React.FC<AdSenseSettingsProps> = ({
  initialConfig = DEFAULT_ADSENSE_CONFIG,
  onSave,
}) => {
  const [config, setConfig] = useState<AdSenseConfig>(initialConfig);
  const [excludedRoutesText, setExcludedRoutesText] = useState<string>(
    initialConfig.globalExcludedRoutes.join('\n'),
  );
  const [excludedRolesText, setExcludedRolesText] = useState<string>(
    initialConfig.globalExcludedRoles.join('\n'),
  );
  const [extraAdsTxtText, setExtraAdsTxtText] = useState<string>(
    initialConfig.adsTxtExtraLines.join('\n'),
  );
  const [saving, setSaving] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    readonly kind: 'success' | 'error';
    readonly text: string;
  } | null>(null);
  const [copiedAdsTxt, setCopiedAdsTxt] = useState<boolean>(false);

  const normalizedConfig = useMemo<AdSenseConfig>(
    () => ({
      ...config,
      publisherId: config.publisherId.trim(),
      sellerDomain: config.sellerDomain.trim() || 'google.com',
      globalExcludedRoutes: parseLines(excludedRoutesText),
      globalExcludedRoles: parseLines(excludedRolesText),
      adsTxtExtraLines: parseLines(extraAdsTxtText),
    }),
    [config, excludedRoutesText, excludedRolesText, extraAdsTxtText],
  );

  const publisherIdValid =
    !normalizedConfig.publisherId || isValidPublisherId(normalizedConfig.publisherId);
  const adsTxtPreview = useMemo(() => generateAdsTxt(normalizedConfig), [normalizedConfig]);

  const handleCopyAdsTxt = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(adsTxtPreview);
      setCopiedAdsTxt(true);
      setTimeout(() => setCopiedAdsTxt(false), 2000);
    } catch {
      setStatusMessage({ kind: 'error', text: 'تعذر نسخ محتوى ملف ads.txt إلى الحافظة.' });
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setStatusMessage(null);

    if (
      normalizedConfig.enabled &&
      !normalizedConfig.testMode &&
      !isValidPublisherId(normalizedConfig.publisherId)
    ) {
      setStatusMessage({
        kind: 'error',
        text: 'يرجى إدخال معرّف ناشر صالح بصيغة ca-pub-XXXXXXXXXXXXXXXX قبل التفعيل خارج وضع الاختبار.',
      });
      return;
    }

    const payload: AdSenseConfig = {
      ...normalizedConfig,
      updatedAt: new Date().toISOString(),
    };

    try {
      setSaving(true);
      await onSave?.(payload);
      setConfig(payload);
      setStatusMessage({
        kind: 'success',
        text: 'تم حفظ إعدادات Google AdSense وتحديث معاينة ملف ads.txt بنجاح.',
      });
    } catch {
      setStatusMessage({ kind: 'error', text: 'حدث خطأ أثناء حفظ إعدادات AdSense.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form dir="rtl" onSubmit={handleSubmit} className="w-full space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-[var(--color-text)]">
          إعدادات إعلانات Google AdSense
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          إدارة التفعيل العالمي، معرّف الناشر، ربط الموافقة على ملفات الارتباط (CMP)، واستثناءات
          المسارات والأدوار مع معاينة مباشرة لملف ads.txt.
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
        <label className="flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => setConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
            className="mt-1 h-4 w-4 rounded border-[var(--color-border)]"
          />
          <span className="space-y-0.5">
            <span className="block text-sm font-semibold text-[var(--color-text)]">
              تفعيل Google AdSense عالمياً
            </span>
            <span className="block text-xs text-[var(--color-text-muted)]">
              السماح بتحميل السكربت وعرض المساحات الإعلانية في الصفحات المؤهلة فقط.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
          <input
            type="checkbox"
            checked={config.autoAdsEnabled}
            onChange={(e) => setConfig((prev) => ({ ...prev, autoAdsEnabled: e.target.checked }))}
            className="mt-1 h-4 w-4 rounded border-[var(--color-border)]"
          />
          <span className="space-y-0.5">
            <span className="block text-sm font-semibold text-[var(--color-text)]">
              تفعيل الإعلانات التلقائية (Auto Ads)
            </span>
            <span className="block text-xs text-[var(--color-text-muted)]">
              تمكين سمة data-ad-auto عند حقن السكربت داخل ترويسة الصفحة.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
          <input
            type="checkbox"
            checked={config.testMode}
            onChange={(e) => setConfig((prev) => ({ ...prev, testMode: e.target.checked }))}
            className="mt-1 h-4 w-4 rounded border-[var(--color-border)]"
          />
          <span className="space-y-0.5">
            <span className="block text-sm font-semibold text-[var(--color-text)]">
              وضع الاختبار / Sandbox
            </span>
            <span className="block text-xs text-[var(--color-text-muted)]">
              عرض مربعات معاينة تجريبية بدلاً من استدعاء خوادم Google الفعلية.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
          <input
            type="checkbox"
            checked={config.requireMarketingConsent}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, requireMarketingConsent: e.target.checked }))
            }
            className="mt-1 h-4 w-4 rounded border-[var(--color-border)]"
          />
          <span className="space-y-0.5">
            <span className="block text-sm font-semibold text-[var(--color-text)]">
              اشتراط موافقة ملفات الارتباط التسويقية (CMP)
            </span>
            <span className="block text-xs text-[var(--color-text-muted)]">
              يمنع تحميل الإعلانات قبل موافقة الزائر على فئة التسويق.
            </span>
          </span>
        </label>
      </section>

      <section className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 md:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="adsense-publisher-id"
            className="block text-sm font-semibold text-[var(--color-text)]"
          >
            معرّف الناشر (Publisher ID)
          </label>
          <input
            id="adsense-publisher-id"
            dir="ltr"
            type="text"
            value={config.publisherId}
            onChange={(e) => setConfig((prev) => ({ ...prev, publisherId: e.target.value }))}
            placeholder="ca-pub-1234567890123456"
            className={`w-full rounded-lg border bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)] ${
              publisherIdValid ? 'border-[var(--color-border)]' : 'border-red-500'
            }`}
          />
          {!publisherIdValid && (
            <p className="text-xs text-red-600">
              صيغة غير صالحة. يجب أن تبدأ بـ ca-pub- متبوعة بـ 16 رقماً.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="adsense-seller-domain"
            className="block text-sm font-semibold text-[var(--color-text)]"
          >
            نطاق البائع المعتمد (Seller Domain)
          </label>
          <input
            id="adsense-seller-domain"
            dir="ltr"
            type="text"
            value={config.sellerDomain}
            onChange={(e) => setConfig((prev) => ({ ...prev, sellerDomain: e.target.value }))}
            placeholder="google.com"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="adsense-excluded-routes"
              className="text-sm font-semibold text-[var(--color-text)]"
            >
              المسارات المستثناة من الإعلانات
            </label>
            <button
              type="button"
              onClick={() => setExcludedRoutesText(DEFAULT_EXCLUDED_AD_ROUTES.join('\n'))}
              className="text-xs font-medium text-[var(--color-primary)] hover:underline"
            >
              استعادة الافتراضي
            </button>
          </div>
          <textarea
            id="adsense-excluded-routes"
            dir="ltr"
            rows={5}
            value={excludedRoutesText}
            onChange={(e) => setExcludedRoutesText(e.target.value)}
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
          <p className="text-xs text-[var(--color-text-muted)]">مسار واحد في كل سطر (مثل /admin).</p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="adsense-excluded-roles"
              className="text-sm font-semibold text-[var(--color-text)]"
            >
              الأدوار المستثناة من الإعلانات
            </label>
            <button
              type="button"
              onClick={() => setExcludedRolesText(DEFAULT_EXCLUDED_AD_ROLES.join('\n'))}
              className="text-xs font-medium text-[var(--color-primary)] hover:underline"
            >
              استعادة الافتراضي
            </button>
          </div>
          <textarea
            id="adsense-excluded-roles"
            dir="ltr"
            rows={5}
            value={excludedRolesText}
            onChange={(e) => setExcludedRolesText(e.target.value)}
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
          <p className="text-xs text-[var(--color-text-muted)]">دور واحد في كل سطر (مثل admin).</p>
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label
            htmlFor="adsense-extra-lines"
            className="block text-sm font-semibold text-[var(--color-text)]"
          >
            سطور إضافية في ملف ads.txt (اختياري)
          </label>
          <textarea
            id="adsense-extra-lines"
            dir="ltr"
            rows={3}
            value={extraAdsTxtText}
            onChange={(e) => setExtraAdsTxtText(e.target.value)}
            placeholder="# reseller.example.com, 123456, RESELLER"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--color-text)]">معاينة ملف /ads.txt</h2>
          <button
            type="button"
            onClick={handleCopyAdsTxt}
            className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
          >
            {copiedAdsTxt ? 'تم النسخ' : 'نسخ المحتوى'}
          </button>
        </div>
        <pre
          dir="ltr"
          className="overflow-x-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4 text-start font-mono text-xs leading-relaxed text-[var(--color-text)]"
        >
          {adsTxtPreview}
        </pre>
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
          {saving ? 'جارٍ الحفظ...' : 'حفظ إعدادات AdSense'}
        </button>
      </div>
    </form>
  );
};
