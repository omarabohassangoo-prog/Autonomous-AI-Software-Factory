/**
 * Arabic RTL Admin Panel for Advanced SEO global defaults, verification codes,
 * hreflang controls, and live previews of /robots.txt, /sitemap.xml, and JSON-LD.
 */
import React, { useMemo, useState } from 'react';
import type {
  SeoGlobalConfig,
  SeoLocale,
  SeoPageRule,
} from '../../../services/growth/seo.config.js';
import {
  buildPageTitle,
  DEFAULT_SEO_CONFIG,
  DEFAULT_SEO_PAGE_RULES,
} from '../../../services/growth/seo.config.js';
import {
  buildOrganizationJsonLd,
  generateRobotsTxt,
  generateSitemapXml,
  safeJsonLdStringify,
} from '../../../services/growth/seo-generators.js';

export interface SeoSettingsProps {
  readonly initialConfig?: SeoGlobalConfig;
  readonly rules?: ReadonlyArray<SeoPageRule>;
  readonly onSave?: (config: SeoGlobalConfig) => void | Promise<void>;
}

type PreviewTab = 'robots' | 'sitemap' | 'jsonld';

const LOCALE_OPTIONS: ReadonlyArray<{ readonly code: SeoLocale; readonly labelAr: string }> = [
  { code: 'ar', labelAr: 'العربية (ar)' },
  { code: 'en', labelAr: 'الإنجليزية (en)' },
];

export const SeoSettings: React.FC<SeoSettingsProps> = ({
  initialConfig = DEFAULT_SEO_CONFIG,
  rules = DEFAULT_SEO_PAGE_RULES,
  onSave,
}) => {
  const [config, setConfig] = useState<SeoGlobalConfig>(initialConfig);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('robots');
  const [copied, setCopied] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    readonly kind: 'success' | 'error';
    readonly text: string;
  } | null>(null);

  const sampleResolvedTitle = useMemo(() => buildPageTitle('الباقات والأسعار', config), [config]);

  const previewContent = useMemo<string>(() => {
    if (previewTab === 'robots') {
      return generateRobotsTxt(config, rules);
    }
    if (previewTab === 'sitemap') {
      return generateSitemapXml(config, rules);
    }
    return JSON.stringify(JSON.parse(safeJsonLdStringify(buildOrganizationJsonLd(config))), null, 2);
  }, [previewTab, config, rules]);

  const toggleLocale = (locale: SeoLocale): void => {
    const exists = config.supportedLocales.includes(locale);
    const next = exists
      ? config.supportedLocales.filter((item) => item !== locale)
      : [...config.supportedLocales, locale];
    if (next.length === 0) return;
    const nextDefault = next.includes(config.defaultLocale) ? config.defaultLocale : next[0];
    setConfig((prev) => ({
      ...prev,
      supportedLocales: next,
      defaultLocale: nextDefault,
    }));
  };

  const handleCopyPreview = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(previewContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMessage({ kind: 'error', text: 'تعذر نسخ المعاينة إلى الحافظة.' });
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setStatusMessage(null);

    if (!config.siteName.trim() || !config.canonicalBaseUrl.trim()) {
      setStatusMessage({
        kind: 'error',
        text: 'يرجى إدخال اسم الموقع والرابط الأساسي (Canonical Base URL).',
      });
      return;
    }

    const payload: SeoGlobalConfig = {
      ...config,
      siteName: config.siteName.trim(),
      canonicalBaseUrl: config.canonicalBaseUrl.trim(),
      googleVerificationCode: config.googleVerificationCode.trim(),
      bingVerificationCode: config.bingVerificationCode.trim(),
      twitterHandle: config.twitterHandle.trim(),
      updatedAt: new Date().toISOString(),
    };

    try {
      setSaving(true);
      await onSave?.(payload);
      setConfig(payload);
      setStatusMessage({
        kind: 'success',
        text: 'تم حفظ الإعدادات العامة لتحسين محركات البحث (SEO) بنجاح.',
      });
    } catch {
      setStatusMessage({ kind: 'error', text: 'حدث خطأ أثناء حفظ إعدادات SEO.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form dir="rtl" onSubmit={handleSubmit} className="w-full space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-[var(--color-text)]">
          الإعدادات العامة لتحسين محركات البحث (SEO)
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          ضبط العناوين والوصف الافتراضي، رموز التحقق من Search Console وBing، روابط hreflang،
          ومعاينة ملفات robots.txt وsitemap.xml وSchema.org JSON-LD.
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
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[var(--color-text)]">اسم الموقع</label>
          <input
            type="text"
            value={config.siteName}
            onChange={(e) => setConfig((prev) => ({ ...prev, siteName: e.target.value }))}
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[var(--color-text)]">
            قالب العنوان (Title Template)
          </label>
          <input
            dir="ltr"
            type="text"
            value={config.titleTemplate}
            onChange={(e) => setConfig((prev) => ({ ...prev, titleTemplate: e.target.value }))}
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
          <p className="text-xs text-[var(--color-text-muted)]">
            معاينة: <strong className="text-[var(--color-text)]">{sampleResolvedTitle}</strong>
          </p>
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label className="block text-sm font-semibold text-[var(--color-text)]">
            العنوان الافتراضي للصفحة الرئيسية
          </label>
          <input
            type="text"
            value={config.defaultTitle}
            onChange={(e) => setConfig((prev) => ({ ...prev, defaultTitle: e.target.value }))}
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-sm font-semibold text-[var(--color-text)]">
              الوصف الافتراضي (Meta Description)
            </label>
            <span className="text-xs tabular-nums text-[var(--color-text-muted)]">
              {config.defaultDescription.length} حرفاً (الموصى به 120–160)
            </span>
          </div>
          <textarea
            rows={3}
            value={config.defaultDescription}
            onChange={(e) => setConfig((prev) => ({ ...prev, defaultDescription: e.target.value }))}
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[var(--color-text)]">
            الرابط الأساسي (Canonical Base URL)
          </label>
          <input
            dir="ltr"
            type="url"
            value={config.canonicalBaseUrl}
            onChange={(e) => setConfig((prev) => ({ ...prev, canonicalBaseUrl: e.target.value }))}
            placeholder="https://example.com"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[var(--color-text)]">
            صورة المشاركة الافتراضية (OG / Twitter Image)
          </label>
          <input
            dir="ltr"
            type="text"
            value={config.defaultOgImage}
            onChange={(e) => setConfig((prev) => ({ ...prev, defaultOgImage: e.target.value }))}
            placeholder="/assets/og-default.png"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[var(--color-text)]">
            رمز تحقق Google Search Console
          </label>
          <input
            dir="ltr"
            type="text"
            value={config.googleVerificationCode}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, googleVerificationCode: e.target.value }))
            }
            placeholder="google-site-verification token"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[var(--color-text)]">
            رمز تحقق Bing Webmaster Tools
          </label>
          <input
            dir="ltr"
            type="text"
            value={config.bingVerificationCode}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, bingVerificationCode: e.target.value }))
            }
            placeholder="msvalidate.01 token"
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[var(--color-text)]">
            اسم المؤسسة (Schema Organization)
          </label>
          <input
            type="text"
            value={config.organizationName}
            onChange={(e) => setConfig((prev) => ({ ...prev, organizationName: e.target.value }))}
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[var(--color-text)]">
            شعار المؤسسة (Logo URL)
          </label>
          <input
            dir="ltr"
            type="text"
            value={config.organizationLogoUrl}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, organizationLogoUrl: e.target.value }))
            }
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label className="block text-sm font-semibold text-[var(--color-text)]">
            حساب X / Twitter (اختياري)
          </label>
          <input
            dir="ltr"
            type="text"
            value={config.twitterHandle}
            onChange={(e) => setConfig((prev) => ({ ...prev, twitterHandle: e.target.value }))}
            placeholder="@brand_handle"
            className="w-full max-w-sm rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-start font-mono text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={config.enableHreflang}
              onChange={(e) => setConfig((prev) => ({ ...prev, enableHreflang: e.target.checked }))}
              className="h-4 w-4 rounded border-[var(--color-border)]"
            />
            <span>تفعيل وسوم تعدد اللغات (hreflang)</span>
          </label>

          <div className="flex flex-wrap items-center gap-4">
            {LOCALE_OPTIONS.map((loc) => (
              <label key={loc.code} className="flex items-center gap-2 text-xs text-[var(--color-text)]">
                <input
                  type="checkbox"
                  checked={config.supportedLocales.includes(loc.code)}
                  onChange={() => toggleLocale(loc.code)}
                  className="h-4 w-4 rounded border-[var(--color-border)]"
                />
                <span>{loc.labelAr}</span>
              </label>
            ))}

            <select
              aria-label="اللغة الافتراضية"
              value={config.defaultLocale}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, defaultLocale: e.target.value as SeoLocale }))
              }
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
            >
              {LOCALE_OPTIONS.filter((loc) => config.supportedLocales.includes(loc.code)).map(
                (loc) => (
                  <option key={loc.code} value={loc.code}>
                    الافتراضية: {loc.labelAr}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'robots', labelAr: 'معاينة robots.txt' },
                { id: 'sitemap', labelAr: 'معاينة sitemap.xml' },
                { id: 'jsonld', labelAr: 'معاينة JSON-LD' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPreviewTab(tab.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  previewTab === tab.id
                    ? 'bg-[var(--color-primary)] text-white'
                    : 'border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]'
                }`}
              >
                {tab.labelAr}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopyPreview}
            className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
          >
            {copied ? 'تم النسخ' : 'نسخ المعاينة'}
          </button>
        </div>

        <pre
          dir="ltr"
          className="max-h-72 overflow-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4 text-start font-mono text-xs leading-relaxed text-[var(--color-text)]"
        >
          {previewContent}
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
          {saving ? 'جارٍ الحفظ...' : 'حفظ إعدادات SEO'}
        </button>
      </div>
    </form>
  );
};
