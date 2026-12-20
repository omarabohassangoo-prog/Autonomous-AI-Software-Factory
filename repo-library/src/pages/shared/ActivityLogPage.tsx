/**
 * Shared Activity Log Page (Arabic RTL) with search filtering.
 */
import React, { useMemo, useState } from 'react';

export interface ActivityEvent {
  id: string;
  actorAr: string;
  actionAr: string;
  moduleAr: string;
  timestampAr: string;
  ipMasked: string;
}

export interface ActivityLogPageProps {
  events: ReadonlyArray<ActivityEvent>;
}

export const ActivityLogPage: React.FC<ActivityLogPageProps> = ({ events }) => {
  const [query, setQuery] = useState<string>('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (item) =>
        item.actorAr.toLowerCase().includes(q) ||
        item.actionAr.toLowerCase().includes(q) ||
        item.moduleAr.toLowerCase().includes(q)
    );
  }, [events, query]);

  return (
    <div dir="rtl" className="mx-auto w-full max-w-5xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-[var(--color-text)]">سجل النشاط</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          تتبع زمني شفاف لكافة الإجراءات المنفذة على الحساب والوحدات المرتبطة به.
        </p>
      </header>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="تصفية حسب المستخدم أو الإجراء أو الوحدة..."
        className="w-full max-w-md rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
      />

      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        <table className="min-w-full divide-y divide-[var(--color-border)] text-sm">
          <thead className="bg-[var(--color-surface-alt)] text-xs text-[var(--color-text-muted)]">
            <tr>
              <th className="px-4 py-3 text-start font-semibold">التوقيت</th>
              <th className="px-4 py-3 text-start font-semibold">المستخدم</th>
              <th className="px-4 py-3 text-start font-semibold">الوحدة</th>
              <th className="px-4 py-3 text-start font-semibold">الحدث</th>
              <th className="px-4 py-3 text-start font-semibold">العنوان (IP)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {filtered.map((event) => (
              <tr key={event.id}>
                <td className="px-4 py-3 text-xs tabular-nums text-[var(--color-text-muted)]">
                  {event.timestampAr}
                </td>
                <td className="px-4 py-3 font-medium text-[var(--color-text)]">{event.actorAr}</td>
                <td className="px-4 py-3 text-[var(--color-text-muted)]">{event.moduleAr}</td>
                <td className="px-4 py-3 text-[var(--color-text)]">{event.actionAr}</td>
                <td dir="ltr" className="px-4 py-3 text-end font-mono text-xs text-[var(--color-text-muted)]">
                  {event.ipMasked}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
