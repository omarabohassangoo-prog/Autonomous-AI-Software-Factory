import type {
  EntityId,
  IsoDateString,
  JsonObject,
  Nullable,
} from '../types/common.types.js';

export type ReportExportFormat = 'CSV' | 'JSON' | 'PRINT';
export type ReportAggregation = 'COUNT' | 'SUM' | 'AVG';

export interface ReportFilterState {
  readonly dateFrom: Nullable<string>;
  readonly dateTo: Nullable<string>;
  readonly ownerId: Nullable<EntityId>;
  readonly beneficiaryId: Nullable<EntityId>;
  readonly groupByKey: Nullable<string>;
}

export interface ReportColumnDef {
  readonly key: string;
  readonly labelAr: string;
  readonly numeric?: boolean;
}

export interface ReportKpiDef {
  readonly key: string;
  readonly labelAr: string;
  readonly sourceField: string;
  readonly aggregation: ReportAggregation;
  readonly unitAr?: string;
}

export interface ReportTemplateRecord {
  readonly id: EntityId;
  readonly reportKey: string;
  readonly titleAr: string;
  readonly descriptionAr: string;
  readonly columns: ReadonlyArray<ReportColumnDef>;
  readonly kpis: ReadonlyArray<ReportKpiDef>;
  readonly dateField: string;
  readonly ownerField: string;
  readonly beneficiaryField: string;
  readonly allowedGroupByFields: ReadonlyArray<{ readonly key: string; readonly labelAr: string }>;
  readonly version: number;
  readonly updatedAt: IsoDateString;
}

export interface ComputedReportKpi {
  readonly key: string;
  readonly labelAr: string;
  readonly value: number;
  readonly formattedValue: string;
}

export interface ReportGroupBucket {
  readonly groupValue: string;
  readonly rows: ReadonlyArray<JsonObject>;
  readonly rowCount: number;
}

export interface GeneratedReportOutput {
  readonly reportId: EntityId;
  readonly reportKey: string;
  readonly titleAr: string;
  readonly filters: ReportFilterState;
  readonly kpis: ReadonlyArray<ComputedReportKpi>;
  readonly columns: ReadonlyArray<ReportColumnDef>;
  readonly groups: ReadonlyArray<ReportGroupBucket>;
  readonly totalRows: number;
  readonly generatedAt: IsoDateString;
}

export interface ReportScheduleConfig {
  readonly scheduleId: EntityId;
  readonly reportKey: string;
  readonly cronExpression: string;
  readonly format: ReportExportFormat;
  readonly recipientIds: ReadonlyArray<EntityId>;
  readonly enabled: boolean;
}

export type ReportScheduleHandler = (
  schedule: ReportScheduleConfig,
  output: GeneratedReportOutput,
) => Promise<void>;
