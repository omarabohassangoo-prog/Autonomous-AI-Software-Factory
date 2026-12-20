/**
 * Reusable CRUD Page Template (Arabic RTL) with deterministic pagination:
 * limit selector (10 / 25 / 50 / 100), next (التالي), prev (السابق), sorting,
 * filtering, bulk actions, and create/edit/delete modals.
 */
import React, { useState } from 'react';
import type { EntityId, Nullable } from '../types/common.types.js';
import type {
  CrudBulkAction,
  CrudColumnDef,
  CrudFilterDef,
  CrudFormFieldDef,
  PaginationLimitOption,
} from './crud.types.js';
import { DEFAULT_PAGINATION_LIMITS } from './crud.types.js';
import type { UseCrudControllerOptions } from './useCrudController.js';
import { useCrudController } from './useCrudController.js';

export interface CrudPageTemplateProps<
  TRecord extends { readonly id: EntityId; readonly deletedAt?: Nullable<string> },
  TFormValues extends Record<string, string | number | boolean>,
> extends UseCrudControllerOptions<TRecord, TFormValues> {
  readonly titleAr: string;
  readonly subtitleAr?: string;
  readonly createLabelAr?: string;
  readonly columns: ReadonlyArray<CrudColumnDef<TRecord>>;
  readonly formFields: ReadonlyArray<CrudFormFieldDef<TFormValues>>;
  readonly filterDefs?: ReadonlyArray<CrudFilterDef>;
  readonly bulkActions?: ReadonlyArray<CrudBulkAction<TRecord>>;
  readonly limitOptions?: ReadonlyArray<PaginationLimitOption>;
  readonly canCreate?: boolean;
  readonly canUpdate?: (record: TRecord) => boolean;
  readonly canDelete?: (record: TRecord) => boolean;
  readonly canRestore?: (record: TRecord) => boolean;
  readonly showSoftDeleteToggle?: boolean;
}

export function CrudPageTemplate<
  TRecord extends { readonly id: EntityId; readonly deletedAt?: Nullable<string> },
  TFormValues extends Record<string, string | number | boolean>,
>(props: CrudPageTemplateProps<TRecord, TFormValues>): React.ReactElement {
  const controller = useCrudController<TRecord, TFormValues>(props);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const limitOptions = props.limitOptions ?? DEFAULT_PAGINATION_LIMITS;

  const rangeStart = controller.items.length === 0 ? 0 : controller.offset + 1;
  const rangeEnd = controller.offset + controller.items.length;

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const errors: Record<string, string> = {};
    for (const field of props.formFields) {
      const value = controller.formValues[field.name];
      if (field.required && (value === '' || value === null || value === undefined)) {
        errors[field.name] = `حقل "${field.labelAr}" مطلوب.`;
        continue;
      }
      if (field.validate) {
        const customError = field.validate(value, controller.formValues);
        if (customError) errors[field.name] = customError;
      }
    }
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors({});
    await controller.submitForm();
  };

  return (
    <section dir="rtl" className="w-full space-y-5">
      <header className="flex flex-col justify-between gap-3 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">{props.titleAr}</h1>
          {props.subtitleAr && (
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">{props.subtitleAr}</p>
          )}
        </div>
        {(props.canCreate ?? true) && (
          <button
            type="button"
            onClick={() => {
              setFormErrors({});
              controller.openCreateModal();
            }}
            className="shrink-0 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
          >
            {props.createLabelAr ?? 'إضافة سجل جديد'}
          </button>
        )}
      </header>

      {/* Toolbar: search, filters, soft-delete toggle */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <input
          type="search"
          value={controller.search}
          onChange={(e) => controller.setSearch(e.target.value)}
          placeholder="ابحث في السجلات..."
          className="min-w-[200px] flex-1 rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
        />

        {props.filterDefs?.map((filter) => (
          <select
            key={filter.key}
            aria-label={filter.labelAr}
            value={controller.filters[filter.key] ?? ''}
            onChange={(e) => controller.setFilter(filter.key, e.target.value)}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          >
            <option value="">{filter.labelAr}: الكل</option>
            {filter.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.labelAr}
              </option>
            ))}
          </select>
        ))}

        {props.showSoftDeleteToggle && (
          <label className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <input
              type="checkbox"
              checked={controller.includeDeleted}
              onChange={(e) => controller.setIncludeDeleted(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--color-border)]"
            />
            <span>إظهار المحذوفة منطقيًا</span>
          </label>
        )}
      </div>

      {/* Bulk action bar */}
      {controller.selectedRecords.length > 0 && props.bulkActions && props.bulkActions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-primary)] bg-[var(--color-surface-alt)] px-4 py-2.5 text-xs">
          <span className="font-semibold text-[var(--color-text)]">
            تم تحديد <strong className="tabular-nums">{controller.selectedRecords.length}</strong> سجل
          </span>
          <div className="flex flex-wrap gap-2">
            {props.bulkActions.map((action) => (
              <button
                key={action.key}
                type="button"
                onClick={async () => {
                  await action.onExecute(controller.selectedRecords);
                  await controller.reload();
                }}
                className={`rounded-md px-3 py-1.5 font-semibold ${
                  action.destructive
                    ? 'border border-red-500/40 text-red-600 hover:bg-red-500/10'
                    : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
                }`}
              >
                {action.labelAr}
              </button>
            ))}
          </div>
        </div>
      )}

      {controller.error && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700">
          {controller.error}
        </div>
      )}

      {/* Data table */}
      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        <table className="min-w-full divide-y divide-[var(--color-border)] text-sm">
          <thead className="bg-[var(--color-surface-alt)] text-xs text-[var(--color-text-muted)]">
            <tr>
              <th className="w-10 px-4 py-3 text-center">
                <input
                  type="checkbox"
                  aria-label="تحديد جميع السجلات"
                  checked={
                    controller.items.length > 0 &&
                    controller.selectedIds.size === controller.items.length
                  }
                  onChange={controller.toggleSelectAll}
                  className="h-4 w-4 rounded border-[var(--color-border)]"
                />
              </th>
              {props.columns.map((col) => (
                <th key={col.key} className="px-4 py-3 text-start font-semibold">
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => controller.toggleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-[var(--color-text)]"
                    >
                      <span>{col.labelAr}</span>
                      {controller.sortBy === col.key && (
                        <span>{controller.sortDirection === 'asc' ? '↑' : '↓'}</span>
                      )}
                    </button>
                  ) : (
                    col.labelAr
                  )}
                </th>
              ))}
              <th className="px-4 py-3 text-end font-semibold">الإجراءات</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--color-border)]">
            {controller.loading ? (
              <tr>
                <td
                  colSpan={props.columns.length + 2}
                  className="px-4 py-10 text-center text-xs text-[var(--color-text-muted)]"
                >
                  جارٍ تحميل السجلات...
                </td>
              </tr>
            ) : controller.items.length === 0 ? (
              <tr>
                <td
                  colSpan={props.columns.length + 2}
                  className="px-4 py-10 text-center text-xs text-[var(--color-text-muted)]"
                >
                  لا توجد سجلات مطابقة لعوامل التصفية الحالية.
                </td>
              </tr>
            ) : (
              controller.items.map((record) => {
                const isDeleted = Boolean(record.deletedAt);
                const allowUpdate = !isDeleted && (props.canUpdate ? props.canUpdate(record) : true);
                const allowDelete = !isDeleted && (props.canDelete ? props.canDelete(record) : true);
                const allowRestore =
                  isDeleted &&
                  Boolean(props.restoreRecord) &&
                  (props.canRestore ? props.canRestore(record) : true);

                return (
                  <tr key={record.id} className={isDeleted ? 'opacity-65' : ''}>
                    <td className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={controller.selectedIds.has(record.id)}
                        onChange={() => controller.toggleSelectRow(record.id)}
                        className="h-4 w-4 rounded border-[var(--color-border)]"
                      />
                    </td>
                    {props.columns.map((col) => (
                      <td key={col.key} className="px-4 py-3 text-[var(--color-text)]">
                        {col.render(record)}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-end">
                      <div className="inline-flex items-center gap-1.5">
                        {allowUpdate && (
                          <button
                            type="button"
                            onClick={() => {
                              setFormErrors({});
                              controller.openEditModal(record);
                            }}
                            className="rounded-md border border-[var(--color-border)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
                          >
                            تعديل
                          </button>
                        )}
                        {allowDelete && (
                          <button
                            type="button"
                            onClick={() => controller.setDeletingRecord(record)}
                            className="rounded-md border border-red-500/40 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-500/10"
                          >
                            حذف
                          </button>
                        )}
                        {allowRestore && (
                          <button
                            type="button"
                            onClick={() => controller.restoreById(record.id)}
                            className="rounded-md border border-emerald-500/40 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/10"
                          >
                            استعادة
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Deterministic Pagination Footer: Limit / Prev / Next */}
      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <label htmlFor="crud-limit-select" className="text-[var(--color-text-muted)]">
            حد العرض:
          </label>
          <select
            id="crud-limit-select"
            value={controller.limit}
            onChange={(e) => controller.setLimit(Number(e.target.value) as PaginationLimitOption)}
            className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 font-semibold tabular-nums text-[var(--color-text)]"
          >
            {limitOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <span className="text-[var(--color-text-muted)] tabular-nums">
            عرض {rangeStart}–{rangeEnd} من إجمالي {controller.totalItems}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!controller.hasPrev || controller.loading}
            onClick={controller.goPrev}
            className="rounded-md border border-[var(--color-border)] px-3.5 py-1.5 font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)] disabled:opacity-40"
          >
            السابق
          </button>
          <button
            type="button"
            disabled={!controller.hasNext || controller.loading}
            onClick={controller.goNext}
            className="rounded-md border border-[var(--color-border)] px-3.5 py-1.5 font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)] disabled:opacity-40"
          >
            التالي
          </button>
        </div>
      </footer>

      {/* Create / Edit Modal */}
      {controller.modalMode && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleFormSubmit}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
          >
            <h2 className="text-lg font-bold text-[var(--color-text)]">
              {controller.modalMode === 'edit' ? 'تعديل السجل' : 'إضافة سجل جديد'}
            </h2>

            <div className="space-y-3">
              {props.formFields.map((field) => {
                const value = controller.formValues[field.name];
                const errText = formErrors[field.name];

                if (field.type === 'checkbox') {
                  return (
                    <label key={field.name} className="flex items-center gap-2 text-sm text-[var(--color-text)]">
                      <input
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) =>
                          controller.setFormValues({
                            ...controller.formValues,
                            [field.name]: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-[var(--color-border)]"
                      />
                      <span>{field.labelAr}</span>
                    </label>
                  );
                }

                return (
                  <label key={field.name} className="block space-y-1">
                    <span className="text-xs font-semibold text-[var(--color-text)]">
                      {field.labelAr} {field.required ? '*' : ''}
                    </span>
                    {field.type === 'textarea' ? (
                      <textarea
                        rows={3}
                        value={String(value ?? '')}
                        placeholder={field.placeholderAr}
                        onChange={(e) =>
                          controller.setFormValues({
                            ...controller.formValues,
                            [field.name]: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                      />
                    ) : field.type === 'select' ? (
                      <select
                        value={String(value ?? '')}
                        onChange={(e) =>
                          controller.setFormValues({
                            ...controller.formValues,
                            [field.name]: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                      >
                        <option value="">اختر...</option>
                        {field.options?.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.labelAr}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type}
                        value={String(value ?? '')}
                        placeholder={field.placeholderAr}
                        onChange={(e) =>
                          controller.setFormValues({
                            ...controller.formValues,
                            [field.name]:
                              field.type === 'number' ? Number(e.target.value) : e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                      />
                    )}
                    {errText && <span className="block text-xs text-red-600">{errText}</span>}
                  </label>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={controller.closeFormModal}
                className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={controller.submitting}
                className="rounded-lg bg-[var(--color-primary)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {controller.submitting ? 'جارٍ الحفظ...' : 'حفظ'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {controller.deletingRecord && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <h2 className="text-lg font-bold text-[var(--color-text)]">تأكيد حذف السجل</h2>
            <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
              سيتم أرشفة هذا السجل منطقيًا (Soft Delete) ويمكن استعادته لاحقًا وفق الصلاحيات المعتمدة.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => controller.setDeletingRecord(null)}
                className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)]"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={controller.submitting}
                onClick={controller.confirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {controller.submitting ? 'جارٍ الحذف...' : 'تأكيد الحذف'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
