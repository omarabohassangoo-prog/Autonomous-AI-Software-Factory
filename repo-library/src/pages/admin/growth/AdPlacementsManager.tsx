/**
 * Arabic RTL Admin Panel for managing Google AdSense placement slots,
 * formats, responsive breakpoint visibility, and per-slot route/role exclusions.
 */
import React, { useMemo, useState } from 'react';
import type { BreakpointTarget } from '../../../types/common.types.js';
import type {
  AdFormat,
  AdPlacementZone,
  AdSlotConfig,
} from '../../../services/growth/adsense.config.js';
import {
  AD_FORMAT_LABELS_AR,
  AD_PLACEMENT_ZONE_LABELS_AR,
  AD_SLOT_ID_REGEX,
  DEFAULT_AD_SLOTS,
  DEFAULT_EXCLUDED_AD_ROLES,
  DEFAULT_EXCLUDED_AD_ROUTES,
} from '../../../services/growth/adsense.config.js';

export interface AdPlacementsManagerProps {
  readonly initialSlots?: ReadonlyArray<AdSlotConfig>;
  readonly onSave?: (slots: ReadonlyArray<AdSlotConfig>) => void | Promise<void>;
}

const BREAKPOINT_OPTIONS: ReadonlyArray<{ readonly key: BreakpointTarget; readonly labelAr: string }> = [
  { key: 'PHONE_320', labelAr: 'جوال (320px+)' },
  { key: 'TABLET_768', labelAr: 'جهاز لوحي (768px+)' },
  { key: 'DESKTOP_1280', labelAr: 'سطح المكتب (1280px+)' },
];

const ZONE_KEYS: ReadonlyArray<AdPlacementZone> = [
  'header_top',
  'sidebar_right',
  'sidebar_left',
  'in_article',
  'between_list_items',
  'footer_bottom',
  'sticky_mobile',
];

const FORMAT_KEYS: ReadonlyArray<AdFormat> = [
  'auto',
  'rectangle',
  'horizontal',
  'vertical',
  'fluid',
];

interface DraftSlot {
  readonly id: string;
  readonly isNew: boolean;
  readonly nameAr: string;
  readonly zone: AdPlacementZone;
  readonly slotId: string;
  readonly format: AdFormat;
  readonly fullWidthResponsive: boolean;
  readonly enabled: boolean;
  readonly visibleBreakpoints: ReadonlyArray<BreakpointTarget>;
  readonly excludedRoutesText: string;
  readonly excludedRolesText: string;
}

function createEmptyDraft(): DraftSlot {
  return {
    id: `slot_${Date.now()}`,
    isNew: true,
    nameAr: '',
    zone: 'in_article',
    slotId: '',
    format: 'auto',
    fullWidthResponsive: true,
    enabled: true,
    visibleBreakpoints: ['PHONE_320', 'TABLET_768', 'DESKTOP_1280'],
    excludedRoutesText: DEFAULT_EXCLUDED_AD_ROUTES.join('\n'),
    excludedRolesText: DEFAULT_EXCLUDED_AD_ROLES.join('\n'),
  };
}

function slotToDraft(slot: AdSlotConfig): DraftSlot {
  return {
    id: slot.id,
    isNew: false,
    nameAr: slot.nameAr,
    zone: slot.zone,
    slotId: slot.slotId,
    format: slot.format,
    fullWidthResponsive: slot.fullWidthResponsive,
    enabled: slot.enabled,
    visibleBreakpoints: [...slot.visibleBreakpoints],
    excludedRoutesText: slot.excludedRoutePrefixes.join('\n'),
    excludedRolesText: slot.excludedRoles.join('\n'),
  };
}

function parseLines(raw: string): ReadonlyArray<string> {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export const AdPlacementsManager: React.FC<AdPlacementsManagerProps> = ({
  initialSlots = DEFAULT_AD_SLOTS,
  onSave,
}) => {
  const [slots, setSlots] = useState<ReadonlyArray<AdSlotConfig>>(initialSlots);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [zoneFilter, setZoneFilter] = useState<AdPlacementZone | 'all'>('all');
  const [draft, setDraft] = useState<DraftSlot | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    readonly kind: 'success' | 'error';
    readonly text: string;
  } | null>(null);

  const filteredSlots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return slots.filter((slot) => {
      if (zoneFilter !== 'all' && slot.zone !== zoneFilter) return false;
      if (!q) return true;
      return (
        slot.nameAr.toLowerCase().includes(q) ||
        slot.slotId.toLowerCase().includes(q) ||
        AD_PLACEMENT_ZONE_LABELS_AR[slot.zone].toLowerCase().includes(q)
      );
    });
  }, [slots, searchQuery, zoneFilter]);

  const toggleSlotEnabled = (slotId: string): void => {
    setSlots((prev) =>
      prev.map((item) =>
        item.id === slotId
          ? { ...item, enabled: !item.enabled, updatedAt: new Date().toISOString() }
          : item,
      ),
    );
  };

  const deleteSlot = (slotId: string): void => {
    setSlots((prev) => prev.filter((item) => item.id !== slotId));
    if (draft?.id === slotId) setDraft(null);
    setStatusMessage({ kind: 'success', text: 'تم حذف الوحدة الإعلانية من القائمة.' });
  };

  const toggleDraftBreakpoint = (bp: BreakpointTarget): void => {
    if (!draft) return;
    const exists = draft.visibleBreakpoints.includes(bp);
    const next = exists
      ? draft.visibleBreakpoints.filter((item) => item !== bp)
      : [...draft.visibleBreakpoints, bp];
    setDraft({ ...draft, visibleBreakpoints: next });
  };

  const handleApplyDraft = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (!draft) return;
    setStatusMessage(null);

    if (!draft.nameAr.trim()) {
      setStatusMessage({ kind: 'error', text: 'يرجى إدخال اسم عربي للوحدة الإعلانية.' });
      return;
    }
    if (!AD_SLOT_ID_REGEX.test(draft.slotId.trim())) {
      setStatusMessage({
        kind: 'error',
        text: 'معرّف الوحدة الإعلانية (Slot ID) يجب أن يتكون من 6 إلى 16 رقماً فقط.',
      });
      return;
    }
    if (draft.visibleBreakpoints.length === 0) {
      setStatusMessage({
        kind: 'error',
        text: 'يرجى اختيار شاشة واحدة على الأقل لإظهار الإعلان عليها.',
      });
      return;
    }

    const updatedSlot: AdSlotConfig = {
      id: draft.id,
      nameAr: draft.nameAr.trim(),
      zone: draft.zone,
      slotId: draft.slotId.trim(),
      format: draft.format,
      fullWidthResponsive: draft.fullWidthResponsive,
      enabled: draft.enabled,
      visibleBreakpoints: draft.visibleBreakpoints,
      excludedRoutePrefixes: parseLines(draft.excludedRoutesText),
      excludedRoles: parseLines(draft.excludedRolesText),
      updatedAt: new Date().toISOString(),
    };

    setSlots((prev) =>
      draft.isNew
        ? [...prev, updatedSlot]
        : prev.map((item) => (item.id === updatedSlot.id ? updatedSlot : item)),
    );
    setDraft(null);
    setStatusMessage({
      kind: 'success',
      text: draft.isNew
        ? 'تمت إضافة الوحدة الإعلانية بنجاح.'
        : 'تم تحديث بيانات الوحدة الإعلانية بنجاح.',
    });
  };

  const handleSaveAll = async (): Promise<void> => {
    setStatusMessage(null);
    try {
      setSaving(true);
      await onSave?.(slots);
      setStatusMessage({ kind: 'success', text: 'تم حفظ جميع مواضع الإعلانات بنجاح.' });
    } catch {
      setStatusMessage({ kind: 'error', text: 'تعذر حفظ مواضع الإعلانات.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div dir="rtl" className="w-full space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[var(--color-text)]">
            إدارة مواضع الإعلانات (Ad Placements)
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            التحكم في مناطق الظهور، الصيغ، الشاشات المستهدفة، واستثناءات الصفحات والأدوار لكل وحدة
            إعلانية.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDraft(createEmptyDraft())}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
          >
            إضافة موضع جديد
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="rounded-lg bg-[var(--color-primary)] px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}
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

      <section className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="بحث بالاسم أو Slot ID أو المنطقة..."
          className="w-full max-w-sm rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
        />
        <select
          aria-label="تصفية حسب منطقة الإعلان"
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value as AdPlacementZone | 'all')}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
        >
          <option value="all">كل المناطق ({slots.length})</option>
          {ZONE_KEYS.map((zone) => (
            <option key={zone} value={zone}>
              {AD_PLACEMENT_ZONE_LABELS_AR[zone]}
            </option>
          ))}
        </select>
      </section>

      {draft && (
        <form
          onSubmit={handleApplyDraft}
          className="space-y-4 rounded-xl border border-[var(--color-primary)] bg-[var(--color-surface)] p-5"
        >
          <h2 className="text-base font-bold text-[var(--color-text)]">
            {draft.isNew ? 'إضافة وحدة إعلانية جديدة' : `تعديل الوحدة: ${draft.nameAr}`}
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                اسم الوحدة
              </label>
              <input
                type="text"
                value={draft.nameAr}
                onChange={(e) => setDraft({ ...draft, nameAr: e.target.value })}
                placeholder="مثال: إعلان أعلى القائمة"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                منطقة العرض
              </label>
              <select
                value={draft.zone}
                onChange={(e) => setDraft({ ...draft, zone: e.target.value as AdPlacementZone })}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              >
                {ZONE_KEYS.map((zone) => (
                  <option key={zone} value={zone}>
                    {AD_PLACEMENT_ZONE_LABELS_AR[zone]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                معرّف الوحدة (Slot ID)
              </label>
              <input
                dir="ltr"
                type="text"
                value={draft.slotId}
                onChange={(e) => setDraft({ ...draft, slotId: e.target.value })}
                placeholder="1000000001"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-start font-mono text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                صيغة الإعلان
              </label>
              <select
                value={draft.format}
                onChange={(e) => setDraft({ ...draft, format: e.target.value as AdFormat })}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              >
                {FORMAT_KEYS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {AD_FORMAT_LABELS_AR[fmt]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <fieldset className="flex flex-wrap items-center gap-4">
              <legend className="mb-1 text-xs font-semibold text-[var(--color-text)]">
                الشاشات المسموح بها
              </legend>
              {BREAKPOINT_OPTIONS.map((bp) => (
                <label key={bp.key} className="flex items-center gap-2 text-xs text-[var(--color-text)]">
                  <input
                    type="checkbox"
                    checked={draft.visibleBreakpoints.includes(bp.key)}
                    onChange={() => toggleDraftBreakpoint(bp.key)}
                    className="h-4 w-4 rounded border-[var(--color-border)]"
                  />
                  <span>{bp.labelAr}</span>
                </label>
              ))}
            </fieldset>

            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
              <input
                type="checkbox"
                checked={draft.fullWidthResponsive}
                onChange={(e) => setDraft({ ...draft, fullWidthResponsive: e.target.checked })}
                className="h-4 w-4 rounded border-[var(--color-border)]"
              />
              <span>عرض كامل متجاوب</span>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                className="h-4 w-4 rounded border-[var(--color-border)]"
              />
              <span>مفعّل</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                المسارات المستثناة لهذه الوحدة
              </label>
              <textarea
                dir="ltr"
                rows={3}
                value={draft.excludedRoutesText}
                onChange={(e) => setDraft({ ...draft, excludedRoutesText: e.target.value })}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-start font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                الأدوار المستثناة لهذه الوحدة
              </label>
              <textarea
                dir="ltr"
                rows={3}
                value={draft.excludedRolesText}
                onChange={(e) => setDraft({ ...draft, excludedRolesText: e.target.value })}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-start font-mono text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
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
              {draft.isNew ? 'اعتماد الإضافة' : 'تطبيق التعديل'}
            </button>
          </div>
        </form>
      )}

      <section className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        <table className="min-w-full divide-y divide-[var(--color-border)] text-sm">
          <thead className="bg-[var(--color-surface-alt)] text-xs text-[var(--color-text-muted)]">
            <tr>
              <th className="px-4 py-3 text-start font-semibold">الوحدة الإعلانية</th>
              <th className="px-4 py-3 text-start font-semibold">المنطقة</th>
              <th className="px-4 py-3 text-start font-semibold">Slot ID</th>
              <th className="px-4 py-3 text-start font-semibold">الصيغة</th>
              <th className="px-4 py-3 text-start font-semibold">الشاشات</th>
              <th className="px-4 py-3 text-center font-semibold">الحالة</th>
              <th className="px-4 py-3 text-end font-semibold">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {filteredSlots.map((slot) => (
              <tr key={slot.id}>
                <td className="px-4 py-3 font-semibold text-[var(--color-text)]">{slot.nameAr}</td>
                <td className="px-4 py-3 text-[var(--color-text)]">
                  {AD_PLACEMENT_ZONE_LABELS_AR[slot.zone]}
                </td>
                <td dir="ltr" className="px-4 py-3 text-end font-mono text-xs text-[var(--color-text-muted)]">
                  {slot.slotId}
                </td>
                <td className="px-4 py-3 text-xs text-[var(--color-text)]">
                  {AD_FORMAT_LABELS_AR[slot.format]}
                </td>
                <td className="px-4 py-3 text-xs text-[var(--color-text-muted)]">
                  {slot.visibleBreakpoints
                    .map((bp) => (bp === 'PHONE_320' ? 'جوال' : bp === 'TABLET_768' ? 'لوحي' : 'مكتب'))
                    .join(' · ')}
                </td>
                <td className="px-4 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => toggleSlotEnabled(slot.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                      slot.enabled
                        ? 'bg-[var(--color-primary)] text-white'
                        : 'border border-[var(--color-border)] text-[var(--color-text-muted)]'
                    }`}
                  >
                    {slot.enabled ? 'مفعّل' : 'معطّل'}
                  </button>
                </td>
                <td className="px-4 py-3 text-end">
                  <div className="inline-flex gap-2">
                    <button
                      type="button"
                      onClick={() => setDraft(slotToDraft(slot))}
                      className="rounded-md border border-[var(--color-border)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSlot(slot.id)}
                      className="rounded-md border border-red-500/40 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-500/10"
                    >
                      حذف
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredSlots.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-[var(--color-text-muted)]">
                  لا توجد مواضع إعلانية مطابقة لمعايير البحث الحالية.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
};
