import type { EntityId, Nullable } from '../types/common.types.js';

export interface LookupOption {
  readonly value: EntityId;
  readonly labelAr: string;
  readonly subtitleAr?: string;
  readonly parentValue?: Nullable<EntityId>;
  readonly archived?: boolean;
}

export interface LookupQueryRequest {
  readonly lookupKey: string;
  readonly search: string;
  readonly parentField?: string;
  readonly parentValue?: Nullable<EntityId>;
  readonly includeIds?: ReadonlyArray<EntityId>;
  readonly limit: number;
}

export interface LookupQueryResponse {
  readonly lookupKey: string;
  readonly options: ReadonlyArray<LookupOption>;
  readonly totalMatched: number;
}

export interface LookupResolver {
  resolve(request: LookupQueryRequest): Promise<ReadonlyArray<LookupOption>>;
}
