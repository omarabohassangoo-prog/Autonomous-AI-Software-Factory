import type React from 'react';
import type { SortDirection } from '../types/api.types.js';
import type {
  AuditedEntity,
  EntityId,
  Nullable,
} from '../types/common.types.js';

export type PaginationLimitOption = 10 | 25 | 50 | 100;
export const DEFAULT_PAGINATION_LIMITS: ReadonlyArray<PaginationLimitOption> = [10, 25, 50, 100];

export type PaginationMode = 'offset' | 'cursor';

export interface CrudListQuery {
  readonly mode: PaginationMode;
  readonly limit: PaginationLimitOption;
  readonly offset: number;
  readonly cursor: Nullable<string>;
  readonly direction: 'next' | 'prev' | 'initial';
  readonly search: string;
  readonly sortBy: Nullable<string>;
  readonly sortDirection: SortDirection;
  readonly filters: Readonly<Record<string, string>>;
  readonly includeDeleted: boolean;
}

export interface CrudListResult<TRecord> {
  readonly items: ReadonlyArray<TRecord>;
  readonly totalItems: number;
  readonly limit: PaginationLimitOption;
  readonly offset: number;
  readonly hasNext: boolean;
  readonly hasPrev: boolean;
  readonly nextCursor: Nullable<string>;
  readonly prevCursor: Nullable<string>;
}

export interface CrudColumnDef<TRecord> {
  readonly key: string;
  readonly labelAr: string;
  readonly sortable?: boolean;
  readonly render: (record: TRecord) => React.ReactNode;
}

export type CrudFieldType = 'text' | 'textarea' | 'number' | 'select' | 'date' | 'checkbox';

export interface CrudFormFieldDef<TValues extends Record<string, string | number | boolean>> {
  readonly name: keyof TValues & string;
  readonly labelAr: string;
  readonly type: CrudFieldType;
  readonly required?: boolean;
  readonly placeholderAr?: string;
  readonly options?: ReadonlyArray<{ readonly value: string; readonly labelAr: string }>;
  readonly validate?: (value: string | number | boolean, allValues: TValues) => string | null;
}

export interface CrudFilterDef {
  readonly key: string;
  readonly labelAr: string;
  readonly options: ReadonlyArray<{ readonly value: string; readonly labelAr: string }>;
}

export interface CrudBulkAction<TRecord> {
  readonly key: string;
  readonly labelAr: string;
  readonly destructive?: boolean;
  readonly onExecute: (selectedRecords: ReadonlyArray<TRecord>) => Promise<void>;
}

export interface OwnedCrudRecord extends AuditedEntity {
  readonly ownerId: EntityId;
  readonly ownerTeamId: Nullable<EntityId>;
  readonly assignedUserIds?: ReadonlyArray<EntityId>;
  readonly beneficiaryId?: Nullable<EntityId>;
}
