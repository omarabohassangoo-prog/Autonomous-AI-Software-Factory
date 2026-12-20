/**
 * Arabic RTL Admin Panel for per-page SEO indexability controls
 * (index/noindex, follow/nofollow, sitemap inclusion, changefreq, priority, and custom meta).
 */
import React, { useMemo, useState } from 'react';
import type {
  SeoChangeFreq,
  SeoGlobalConfig,
  SeoPageRule,
} from '../../../services/growth/seo.config.js';
import {
  DEFAULT_SEO_CONFIG,
  DEFAULT_SEO_PAGE_RULES,
  normalizePathname,
} from '../../../services/growth/seo.config.js';

export interface SeoPagesManagerProps {
  readonly config?: SeoGlobalConfig;
  readonly initialRules?: ReadonlyArray<SeoPageRule>;
  readonly onSave?: (rules: ReadonlyArray<SeoPageRule>) => void | Promise<void>;
}

type IndexFilter = 'all' | 'indexed' | 'noindex';

const CHANGEFREQ_OPTIONS: ReadonlyArray<{ readonly value: SeoChangeFreq; readonly labelAr: string }> = [
  { value: 'always', labelAr: 'دائماً' },
  { value: 'hourly', labelAr: 'كل ساعة' },
  { value: 'daily', labelAr: 'يومياً' },
  { value: 'weekly', labelAr: 'أسبوعياً' },
  { value: 'monthly', labelAr: 'شهرياً' },
  { value: 'yearly', labelAr: 'سنوياً' },
  { value: 'never', labelAr: 'أبداً' },
];

interface DraftRule {
  readonly id: string;
  readonly isNew: boolean;
  readonly pathPattern: string;
  readonly labelAr: string;
  readonly index: boolean;
  readonly follow: boolean;
  readonly includeInSitemap: boolean;
  readonly changefreq: SeoChangeFreq;
  readonly priority: number;
  readonly customTitle: string;
  readonly customDescription: string;
  readonly ogImage: string;
  readonly canonicalUrl: string;
}

function createEmptyRule(): DraftRule {
  return {
    id: `seo_${Date.now()}`,
    isNew: true,
    pathPattern: '/',
    labelAr: '',
    index: true,
    follow: true,
    includeInSitemap: true,
    changefreq: 'weekly',
    priority: 0.7,
    customTitle: '',
    customDescription: '',
    ogImage: '',
    canonicalUrl: '',
  };
}

function ruleToDraft(rule: SeoPageRule): DraftRule {
  return {
    id: rule.id,
    isNew: false,
    pathPattern: rule.pathPattern,
    labelAr: rule.labelAr,
    index: rule.index,
    follow: rule.follow,
    includeInSitemap: rule.includeInSitemap,
    changefreq: rule.changefreq,
    priority: rule.priority,
    customTitle: rule.customTitle ?? '',
    customDescription: rule.customDescription ?? '',
    ogImage: rule.ogImage ?? '',
    canonicalUrl: rule.canonicalUrl ?? '',
  };
}

export const SeoPagesManager: React.FC<SeoPagesManagerProps> = ({
  config = DEFAULT_SEO_CONFIG,
  initialRules = DEFAULT_SEO_PAGE_RULES,
  onSave,
}) => {
  const [rules, setRules] = useState<ReadonlyArray<SeoPageRule>>(initialRules);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [indexFilter, setIndexFilter] = useState<IndexFilter>('all');
  const [draft, setDraft] = useState<DraftRule | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    readonly kind: 'success' | 'error';
    readonly text: string;
  } | null>(null);

  const stats = useMemo(() => {
    const indexed = rules.filter((r) => r.index).length;
    const inSitemap = rules.filter((r) => r.index && r.includeInSitemap).length;
    const noindex = rules.length - indexed;
    return { total: rules.length, indexed, inSitemap, noindex };
  }, [rules]);

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rules.filter((rule) => {
      if (indexFilter === 'indexed' && !rule.index) return false;
      if (indexFilter === 'noindex' && rule.index) return false;
      if (!q) return true;
      return (
        rule.pathPattern.toLowerCase().includes(q) ||
        rule.labelAr.toLowerCase().includes(q) ||
        (rule.customTitle?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [rules, searchQuery, indexFilter]);

  const toggleRuleField = (
    ruleId: string,
    field: 'index' | 'follow' | 'includeInSitemap',
  ): void => {
    setRules((prev) =>
      prev.map((rule) => {
        if (rule.id !== ruleId) return rule;
        const nextVal = !rule[field];
        return {
          ...rule,
          [field]: nextVal,
          ...(field === 'index' && !nextVal ? { includeInSitemap: false } : {}),
          updatedAt: new Date().toISOString(),
        };
      }),
    );
  };

  const deleteRule = (ruleId: string): void => {
    setRules((prev) => prev.filter((rule) => rule.id !== ruleId));
    if (draft?.id === ruleId) setDraft(null);
    setStatusMessage({ kind: 'success', text: 'تم حذف قاعدة الصفحة من قائمة الفهرسة.' });
  };

  const handleApplyDraft = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (!draft) return;
    setStatusMessage(null);

    const normalizedPath = normalizePathname(draft.pathPattern);
    if (!draft.labelAr.trim()) {
      setStatusMessage({ kind: 'error', text: 'يرجى إدخال وصف عربي واضح للصفحة أو المسار.' });
      return;
    }

    const updatedRule: SeoPageRule = {
      id: draft.id,
      pathPattern: normalizedPath,
      labelAr: draft.labelAr.trim(),
      index: draft.index,
      follow: draft.follow,
      includeInSitemap: draft.index ? draft.includeInSitemap : false,
      changefreq: draft.changefreq,
      priority: Math.max(0, Math.min(1, Number.isFinite(draft.priority) ? draft.priority : 0.5)),
      ...(draft.customTitle.trim() ? { customTitle: draft.customTitle.trim() } : {}),
      ...(draft.customDescription.trim()
        ? { customDescription: draft.customDescription.trim() }
        : {}),
      ...(draft.ogImage.trim() ? { ogImage: draft.ogImage.trim() } : {}),
      ...(draft.canonicalUrl.trim() ? { canonicalUrl: draft.canonicalUrl.trim() } : {}),
      updatedAt: new Date().toISOString(),
    };

    setRules((prev) =>
      draft.isNew
        ? [...prev, updatedRule]
        : prev.map((item) => (item.id === updatedRule.id ? updatedRule : item)),
    );
    setDraft(null);
    setStatusMessage({
      kind: 'success',
      text: draft.isNew ? 'تمت إضافة قاعدة الفهرسة بنجاح.' : 'تم تحديث قاعدة الفهرسة بنجاح.',
    });
  };

  const handleSaveAll = async (): Promise<void> => {
    setStatusMessage(null);
    try {
      setSaving(true);
      await onSave?.(rules);
      setStatusMessage({
        kind: 'success',
        text: 'تم حفظ قواعد الفهرسة وخريطة الموقع (Sitemap) بنجاح.',
      });
    } catch {
      setStatusMessage({ kind: 'error', text: 'تعذر حفظ قواعد صفحات SEO.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div dir="rtl" className="w-full space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[var(--color-text)]">
            إدارة فهرسة الصفحات (SEO Pages &amp; Indexability)
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            تحديد حالة index / noindex وfollow / nofollow، أولوية خريطة الموقع، والبيانات الوصفية
            المخصصة لكل مسار في <span dir="ltr">{config.canonicalBaseUrl}</span>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDraft(createEmptyRule())}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
          >
            إضافة قاعدة مسار
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="rounded-lg bg-[var(--color-primary)] px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ القواعد'}
          </button>
        </div>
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

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <article className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p className="text-xs text-[var(--color-text-muted)]">إجمالي القواعد</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {stats.total}
          </p>
        </article>
        <article className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p className="text-xs text-[var(--color-text-muted)]">قابلة للفهرسة (index)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-primary)]">
            {stats.indexed}
          </p>
        </article>
        <article className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p className="text-xs text-[var(--color-text-muted)]">مدرجة في Sitemap</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {stats.inSitemap}
          </p>
        </article>
        <article className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p className="text-xs text-[var(--color-text-muted)]">محجوبة (noindex)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-red-600">{stats.noindex}</p>
        </article>
      </section>

      <section className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="بحث بالمسار أو الاسم أو العنوان المخصص..."
          className="w-full max-w-sm rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
        />
        <select
          aria-label="تصفية حالة الفهرسة"
          value={indexFilter}
          onChange={(e) => setIndexFilter(e.target.value as IndexFilter)}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
        >
          <option value="all">الكل ({stats.total})</option>
          <option value="indexed">مفهرسة فقط ({stats.indexed})</option>
          <option value="noindex">محجوبة noindex فقط ({stats.noindex})</option>
        </select>
      </section>

      {draft && (
        <form
          onSubmit={handleApplyDraft}
          className="space-y-4 rounded-xl border border-[var(--color-primary)] bg-[var(--color-surface)] p-5"
        >
          <h2 className="text-base font-bold text-[var(--color-text)]">
            {draft.isNew ? 'إضافة قاعدة SEO لمسار جديد' : `تعديل قاعدة: ${draft.pathPattern}`}
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">المسار</label>
              <input
                dir="ltr"
                type="text"
                value={draft.pathPattern}
                onChange={(e) => setDraft({ ...draft, pathPattern: e.target.value })}
                placeholder="/services"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-start font-mono text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                الوصف العربي
              </label>
              <input
                type="text"
                value={draft.labelAr}
                onChange={(e) => setDraft({ ...draft, labelAr: e.target.value })}
                placeholder="صفحة الخدمات"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                معدل التحديث (changefreq)
              </label>
              <select
                value={draft.changefreq}
                onChange={(e) =>
                  setDraft({ ...draft, changefreq: e.target.value as SeoChangeFreq })
                }
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)]"
              >
                {CHANGEFREQ_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.labelAr}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                الأولوية (0.0 – 1.0)
              </label>
              <input
                type="number"
                min={0}
                max={1}
                step={0.1}
                value={draft.priority}
                onChange={(e) => setDraft({ ...draft, priority: Number(e.target.value) })}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm tabular-nums text-[var(--color-text)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
              <input
                type="checkbox"
                checked={draft.index}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    index: e.target.checked,
                    includeInSitemap: e.target.checked ? draft.includeInSitemap : false,
                  })
                }
                className="h-4 w-4 rounded border-[var(--color-border)]"
              />
              <span>السماح بالفهرسة (index)</span>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
              <input
                type="checkbox"
                checked={draft.follow}
                onChange={(e) => setDraft({ ...draft, follow: e.target.checked })}
                className="h-4 w-4 rounded border-[var(--color-border)]"
              />
              <span>تتبع الروابط (follow)</span>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
              <input
                type="checkbox"
                disabled={!draft.index}
                checked={draft.index && draft.includeInSitemap}
                onChange={(e) => setDraft({ ...draft, includeInSitemap: e.target.checked })}
                className="h-4 w-4 rounded border-[var(--color-border)] disabled:opacity-50"
              />
              <span>إدراج في sitemap.xml</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                عنوان مخصص (اختياري)
              </label>
              <input
                type="text"
                value={draft.customTitle}
                onChange={(e) => setDraft({ ...draft, customTitle: e.target.value })}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                رابط Canonical مخصص (اختياري)
              </label>
              <input
                dir="ltr"
                type="text"
                value={draft.canonicalUrl}
                onChange={(e) => setDraft({ ...draft, canonicalUrl: e.target.value })}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-start font-mono text-xs text-[var(--color-text)]"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                وصف Meta مخصص (اختياري)
              </label>
              <textarea
                rows={2}
                value={draft.customDescription}
                onChange={(e) => setDraft({ ...draft, customDescription: e.target.value })}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              {draft.isNew ? 'إضافة القاعدة' : 'تطبيق التعديل'}
            </button>
          </div>
        </form>
      )}

      <section className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        <table className="min-w-full divide-y divide-[var(--color-border)] text-sm">
          <thead className="bg-[var(--color-surface-alt)] text-xs text-[var(--color-text-muted)]">
            <tr>
              <th className="px-4 py-3 text-start font-semibold">المسار</th>
              <th className="px-4 py-3 text-start font-semibold">الصفحة</th>
              <th className="px-4 py-3 text-center font-semibold">Index</th>
              <th className="px-4 py-3 text-center font-semibold">Follow</th>
              <th className="px-4 py-3 text-center font-semibold">Sitemap</th>
              <th className="px-4 py-3 text-center font-semibold">الأولوية</th>
              <th className="px-4 py-3 text-end font-semibold">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {filteredRules.map((rule) => (
              <tr key={rule.id}>
                <td dir="ltr" className="px-4 py-3 text-end font-mono text-xs text-[var(--color-text)]">
                  {rule.pathPattern}
                </td>
                <td className="px-4 py-3 font-medium text-[var(--color-text)]">{rule.labelAr}</td>
                <td className="px-4 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => toggleRuleField(rule.id, 'index')}
                    className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold ${
                      rule.index
                        ? 'bg-[var(--color-primary)] text-white'
                        : 'border border-red-500/40 bg-red-500/10 text-red-600'
                    }`}
                  >
                    {rule.index ? 'index' : 'noindex'}
                  </button>
                </td>
                <td className="px-4 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => toggleRuleField(rule.id, 'follow')}
                    className="rounded-md border border-[var(--color-border)] px-2 py-1 font-mono text-[11px] text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
                  >
                    {rule.follow ? 'follow' : 'nofollow'}
                  </button>
                </td>
                <td className="px-4 py-3 text-center">
                  <input
                    type="checkbox"
                    disabled={!rule.index}
                    checked={rule.index && rule.includeInSitemap}
                    aria-label={`إدراج ${rule.pathPattern} في خريطة الموقع`}
                    onChange={() => toggleRuleField(rule.id, 'includeInSitemap')}
                    className="h-4 w-4 rounded border-[var(--color-border)] disabled:opacity-40"
                  />
                </td>
                <td className="px-4 py-3 text-center text-xs tabular-nums text-[var(--color-text-muted)]">
                  {rule.priority.toFixed(1)}
                </td>
                <td className="px-4 py-3 text-end">
                  <div className="inline-flex gap-2">
                    <button
                      type="button"
                      onClick={() => setDraft(ruleToDraft(rule))}
                      className="rounded-md border border-[var(--color-border)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRule(rule.id)}
                      className="rounded-md border border-red-500/40 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-500/10"
                    >
                      حذف
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredRules.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-[var(--color-text-muted)]">
                  لا توجد قواعد مطابقة للبحث الحالي.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
};
