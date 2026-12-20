import { NotFoundError } from '../core/errors.js';
import { generateId, nowIso } from '../core/helper.js';
import type { JsonObject } from '../types/common.types.js';
import type {
  ComputedReportKpi,
  GeneratedReportOutput,
  ReportFilterState,
  ReportGroupBucket,
  ReportScheduleConfig,
  ReportScheduleHandler,
  ReportTemplateRecord,
} from './report.types.js';

/**
 * Neutralize spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
function sanitizeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const formulaRisk = /^[=+\-@\t\r]/.test(str);
  const safe = formulaRisk ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export class ReportEngineService {
  private readonly templates = new Map<string, ReportTemplateRecord>();
  private readonly schedules = new Map<string, ReportScheduleConfig>();

  public registerTemplate(
    input: Omit<ReportTemplateRecord, 'id' | 'version' | 'updatedAt'>,
  ): ReportTemplateRecord {
    const existing = this.templates.get(input.reportKey);
    const record: ReportTemplateRecord = {
      ...input,
      id: existing?.id ?? generateId('rtpl'),
      version: existing ? existing.version + 1 : 1,
      updatedAt: nowIso(),
    };
    this.templates.set(record.reportKey, record);
    return record;
  }

  public listTemplates(): ReadonlyArray<ReportTemplateRecord> {
    return Array.from(this.templates.values());
  }

  public generateReport(
    reportKey: string,
    rawRows: ReadonlyArray<JsonObject>,
    filters: ReportFilterState,
  ): GeneratedReportOutput {
    const tpl = this.templates.get(reportKey);
    if (!tpl) {
      throw new NotFoundError(`Report template "${reportKey}"`, 'قالب التقرير');
    }

    const fromMs = filters.dateFrom ? new Date(filters.dateFrom).getTime() : null;
    const toMs = filters.dateTo ? new Date(filters.dateTo).getTime() + 86_399_999 : null;

    const filtered = rawRows.filter((row) => {
      if (fromMs !== null || toMs !== null) {
        const rawDate = row[tpl.dateField];
        if (typeof rawDate !== 'string') return false;
        const ts = new Date(rawDate).getTime();
        if (fromMs !== null && ts < fromMs) return false;
        if (toMs !== null && ts > toMs) return false;
      }
      if (filters.ownerId && String(row[tpl.ownerField] ?? '') !== filters.ownerId) {
        return false;
      }
      if (
        filters.beneficiaryId &&
        String(row[tpl.beneficiaryField] ?? '') !== filters.beneficiaryId
      ) {
        return false;
      }
      return true;
    });

    const kpis: ComputedReportKpi[] = tpl.kpis.map((kpi) => {
      if (kpi.aggregation === 'COUNT') {
        const count = filtered.length;
        return {
          key: kpi.key,
          labelAr: kpi.labelAr,
          value: count,
          formattedValue: `${count}${kpi.unitAr ? ` ${kpi.unitAr}` : ''}`,
        };
      }

      const nums = filtered
        .map((row) => Number(row[kpi.sourceField]))
        .filter((n) => Number.isFinite(n));
      const sum = nums.reduce((acc, n) => acc + n, 0);
      const val = kpi.aggregation === 'AVG' ? (nums.length > 0 ? sum / nums.length : 0) : sum;
      const rounded = Math.round(val * 100) / 100;
      return {
        key: kpi.key,
        labelAr: kpi.labelAr,
        value: rounded,
        formattedValue: `${rounded.toLocaleString('en-US')}${kpi.unitAr ? ` ${kpi.unitAr}` : ''}`,
      };
    });

    const groupKey = filters.groupByKey?.trim() || null;
    const groups: ReportGroupBucket[] = [];
    if (groupKey && tpl.allowedGroupByFields.some((g) => g.key === groupKey)) {
      const bucketMap = new Map<string, JsonObject[]>();
      for (const row of filtered) {
        const label = String(row[groupKey] ?? 'غير مصنف');
        const list = bucketMap.get(label) ?? [];
        list.push(row);
        bucketMap.set(label, list);
      }
      for (const [groupValue, rows] of bucketMap.entries()) {
        groups.push({ groupValue, rows, rowCount: rows.length });
      }
    } else {
      groups.push({ groupValue: 'كافة النتائج', rows: filtered, rowCount: filtered.length });
    }

    return {
      reportId: generateId('rpt'),
      reportKey: tpl.reportKey,
      titleAr: tpl.titleAr,
      filters,
      kpis,
      columns: tpl.columns,
      groups,
      totalRows: filtered.length,
      generatedAt: nowIso(),
    };
  }

  /**
   * Exports report as UTF-8 BOM CSV so Arabic characters display cleanly in Excel.
   */
  public exportCsv(output: GeneratedReportOutput): string {
    const headerRow = output.columns.map((c) => sanitizeCsvCell(c.labelAr)).join(',');
    const dataRows: string[] = [];
    for (const group of output.groups) {
      for (const row of group.rows) {
        dataRows.push(output.columns.map((c) => sanitizeCsvCell(row[c.key])).join(','));
      }
    }
    return `\uFEFF${[headerRow, ...dataRows].join('\r\n')}`;
  }

  public exportJson(output: GeneratedReportOutput): string {
    return JSON.stringify(output, null, 2);
  }

  public registerSchedule(config: ReportScheduleConfig): void {
    this.schedules.set(config.scheduleId, config);
  }

  public async runScheduledReport(
    scheduleId: string,
    rawRows: ReadonlyArray<JsonObject>,
    filters: ReportFilterState,
    handler: ReportScheduleHandler,
  ): Promise<GeneratedReportOutput> {
    const schedule = this.schedules.get(scheduleId);
    if (!schedule || !schedule.enabled) {
      throw new NotFoundError(`Report schedule "${scheduleId}"`, 'جدولة التقرير');
    }
    const output = this.generateReport(schedule.reportKey, rawRows, filters);
    await handler(schedule, output);
    return output;
  }
}
