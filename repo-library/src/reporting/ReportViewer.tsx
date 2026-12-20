/**
 * Report Viewer Component (Arabic RTL).
 * Features date/owner/beneficiary/group-by filters, summary KPI cards,
 * grouped tables, CSV/JSON export downloads, and print-ready trigger.
 */
import React, { useState } from 'react';
import type {
  GeneratedReportOutput,
  ReportFilterState,
} from './report.types.js';

export interface ReportViewerProps {
  readonly output: GeneratedReportOutput;
  readonly groupByOptions?: ReadonlyArray<{ readonly key: string; readonly labelAr: string }>;
  readonly onApplyFilters?: (filters: ReportFilterState) => void;
  readonly onExportCsv?: (output: GeneratedReportOutput) => string;
  readonly onExportJson?: (output: GeneratedReportOutput) => string;
  readonly onPrint?: (output: GeneratedReportOutput) => void;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export const ReportViewer: React.FC<ReportViewerProps> = ({
  output,
  groupByOptions = [],
  onApplyFilters,
  onExportCsv,
  onExportJson,
  onPrint,
}) => {
  const [dateFrom, setDateFrom] = useState(output.filters.dateFrom ?? '');
  const [dateTo, setDateTo] = useState(output.filters.dateTo ?? '');
  const [ownerId, setOwnerId] = useState(output.filters.ownerId ?? '');
  const [beneficiaryId, setBeneficiaryId] = useState(output.filters.beneficiaryId ?? '');
  const [groupByKey, setGroupByKey] = useState(output.filters.groupByKey ?? '');

  const handleFilterSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onApplyFilters?.({
      dateFrom: dateFrom || null,
      dateTo: dateTo || null,
      ownerId: ownerId.trim() || null,
      beneficiaryId: beneficiaryId.trim() || null,
      groupByKey: groupByKey || null,
    });
  };

  const handleCsv = (): void => {
    if (!onExportCsv) return;
    const csv = onExportCsv(output);
    triggerDownload(`${output.reportKey}-${output.reportId}.csv`, csv, 'text/csv;charset=utf-8');
  };

  const handleJson = (): void => {
    if (!onExportJson) return;
    const json = onExportJson(output);
    triggerDownload(`${output.reportKey}-${output.reportId}.json`, json, 'application/json;charset=utf-8');
  };

  return (
    <section dir="rtl" className="w-full space-y-6">
      <header className="flex flex-col justify-between gap-3 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[var(--color-text)]">{output.titleAr}</h1>
          <p className="text-xs text-[var(--color-text-muted)] tabular-nums">
            إجمالي السجلات: {output.totalRows} · تم التوليد في:{' '}
            {output.generatedAt.slice(0, 19).replace('T', ' ')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {onExportCsv && (
            <button
              type="button"
              onClick={handleCsv}
              className="rounded-lg border border-[var(--color-border)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
            >
              تصدير CSV
            </button>
          )}
          {onExportJson && (
            <button
              type="button"
              onClick={handleJson}
              className="rounded-lg border border-[var(--color-border)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
            >
              تصدير JSON
            </button>
          )}
          <button
            type="button"
            onClick={() => (onPrint ? onPrint(output) : window.print())}
            className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            طباعة التقرير
          </button>
        </div>
      </header>

      {/* Filters */}
      {onApplyFilters && (
        <form
          onSubmit={handleFilterSubmit}
          className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:grid-cols-2 lg:grid-cols-6 print:hidden"
        >
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">من تاريخ</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-2.5 py-1.5 text-[var(--color-text)]"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">إلى تاريخ</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-2.5 py-1.5 text-[var(--color-text)]"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">معرّف المالك</span>
            <input
              type="text"
              dir="ltr"
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              placeholder="usr_..."
              className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-2.5 py-1.5 text-end text-[var(--color-text)]"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">معرّف المستفيد</span>
            <input
              type="text"
              dir="ltr"
              value={beneficiaryId}
              onChange={(e) => setBeneficiaryId(e.target.value)}
              placeholder="ben_..."
              className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-2.5 py-1.5 text-end text-[var(--color-text)]"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--color-text-muted)]">تجميع حسب</span>
            <select
              value={groupByKey}
              onChange={(e) => setGroupByKey(e.target.value)}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[var(--color-text)]"
            >
              <option value="">بدون تجميع</option>
              {groupByOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.labelAr}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-[var(--color-primary)] py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              تحديث التقرير
            </button>
          </div>
        </form>
      )}

      {/* KPIs */}
      {output.kpis.length > 0 && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {output.kpis.map((kpi) => (
            <article
              key={kpi.key}
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <p className="text-xs text-[var(--color-text-muted)]">{kpi.labelAr}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-text)]">
                {kpi.formattedValue}
              </p>
            </article>
          ))}
        </section>
      )}

      {/* Grouped tables */}
      <div className="space-y-5">
        {output.groups.map((group) => (
          <div
            key={group.groupValue}
            className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface-alt)] px-4 py-2.5 text-xs">
              <span className="font-bold text-[var(--color-text)]">{group.groupValue}</span>
              <span className="tabular-nums text-[var(--color-text-muted)]">
                {group.rowCount} سجل
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[var(--color-border)] text-xs">
                <thead className="bg-[var(--color-surface-alt)] text-[var(--color-text-muted)]">
                  <tr>
                    {output.columns.map((col) => (
                      <th
                        key={col.key}
                        className={`px-4 py-2.5 font-semibold ${
                          col.numeric ? 'text-end' : 'text-start'
                        }`}
                      >
                        {col.labelAr}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {group.rows.map((row, idx) => (
                    <tr key={`${group.groupValue}-${idx}`}>
                      {output.columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-4 py-2.5 text-[var(--color-text)] ${
                            col.numeric ? 'text-end tabular-nums' : 'text-start'
                          }`}
                        >
                          {row[col.key] === null || row[col.key] === undefined
                            ? '-'
                            : String(row[col.key])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
