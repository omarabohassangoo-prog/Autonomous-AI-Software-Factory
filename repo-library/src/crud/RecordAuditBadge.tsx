/**
 * Record Audit Badge (Arabic RTL) showing owner, version, created_at, updated_at,
 * and deleted_at soft-delete status.
 */
import React from 'react';
import type { IsoDateString, Nullable } from '../types/common.types.js';

export interface RecordAuditBadgeProps {
  readonly ownerLabelAr?: string;
  readonly version: number;
  readonly createdAt: IsoDateString;
  readonly updatedAt: IsoDateString;
  readonly deletedAt: Nullable<IsoDateString>;
  readonly compact?: boolean;
}

function formatIsoAr(iso: IsoDateString): string {
  return iso.slice(0, 16).replace('T', ' ');
}

export const RecordAuditBadge: React.FC<RecordAuditBadgeProps> = ({
  ownerLabelAr,
  version,
  createdAt,
  updatedAt,
  deletedAt,
  compact = false,
}) => {
  if (compact) {
    return (
      <div dir="rtl" className="inline-flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-text-muted)]">
        <span className="font-mono tabular-nums">v{version}</span>
        <span>·</span>
        <span className="tabular-nums">{formatIsoAr(updatedAt)}</span>
        {deletedAt && (
          <span className="font-semibold text-red-600">· محذوف منطقيًا</span>
        )}
      </div>
    );
  }

  return (
    <dl
      dir="rtl"
      className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3 text-[11px] sm:grid-cols-4"
    >
      <div>
        <dt className="text-[var(--color-text-muted)]">المالك / الإصدار</dt>
        <dd className="mt-0.5 font-semibold text-[var(--color-text)]">
          {ownerLabelAr ?? 'غير محدد'} · <span className="font-mono tabular-nums">v{version}</span>
        </dd>
      </div>
      <div>
        <dt className="text-[var(--color-text-muted)]">تاريخ الإنشاء</dt>
        <dd dir="ltr" className="mt-0.5 text-end font-mono tabular-nums text-[var(--color-text)]">
          {formatIsoAr(createdAt)}
        </dd>
      </div>
      <div>
        <dt className="text-[var(--color-text-muted)]">آخر تحديث</dt>
        <dd dir="ltr" className="mt-0.5 text-end font-mono tabular-nums text-[var(--color-text)]">
          {formatIsoAr(updatedAt)}
        </dd>
      </div>
      <div>
        <dt className="text-[var(--color-text-muted)]">حالة الحذف</dt>
        <dd
          className={`mt-0.5 font-semibold ${
            deletedAt ? 'text-red-600' : 'text-emerald-700'
          }`}
        >
          {deletedAt ? `محذوف (${formatIsoAr(deletedAt)})` : 'نشط'}
        </dd>
      </div>
    </dl>
  );
};
