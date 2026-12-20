import type { IsoDateString, JsonObject, JsonValue, LocaleCode, Nullable } from './common.types.js';
import type { AuthContext } from './user-rbac.types.js';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';

export interface ApiErrorDetail {
  readonly field: Nullable<string>;
  readonly code: string;
  readonly message: string;
  readonly messageAr: string;
}

export interface ApiErrorPayload {
  readonly code: string;
  readonly message: string;
  readonly messageAr: string;
  readonly statusCode: number;
  readonly details: ReadonlyArray<ApiErrorDetail>;
  readonly requestId: string;
}

export type SortDirection = 'asc' | 'desc';
export type FilterOperator = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'in';

export interface FilterCriterion {
  readonly field: string;
  readonly operator: FilterOperator;
  readonly value: JsonValue;
}

export interface PaginationParams {
  readonly page: number;
  readonly perPage: number;
}

export interface PaginationMeta {
  readonly page: number;
  readonly perPage: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPrevPage: boolean;
}

export interface ListQueryParams extends PaginationParams {
  readonly search?: string;
  readonly sortBy?: string;
  readonly sortDirection: SortDirection;
  readonly filters: ReadonlyArray<FilterCriterion>;
}

export interface ApiMeta {
  readonly requestId: string;
  readonly correlationId: string;
  readonly apiVersion: string;
  readonly timestamp: IsoDateString;
  readonly locale: LocaleCode;
  readonly pagination?: PaginationMeta;
  readonly extra?: JsonObject;
}

export interface ApiSuccessEnvelope<TData> {
  readonly success: true;
  readonly data: TData;
  readonly error: null;
  readonly meta: ApiMeta;
}

export interface ApiErrorEnvelope {
  readonly success: false;
  readonly data: null;
  readonly error: ApiErrorPayload;
  readonly meta: ApiMeta;
}

export type ApiEnvelope<TData> = ApiSuccessEnvelope<TData> | ApiErrorEnvelope;
export type HttpHeaders = Record<string, string | undefined>;

export interface HttpRequest<
  TBody = unknown,
  TQuery extends Record<string, string | string[] | undefined> = Record<string, string | string[] | undefined>,
  TParams extends Record<string, string> = Record<string, string>,
> {
  readonly method: HttpMethod;
  readonly path: string;
  readonly headers: HttpHeaders;
  readonly body: TBody;
  readonly query: TQuery;
  readonly params: TParams;
  readonly ip: string;
  requestId: string;
  correlationId: string;
  locale: LocaleCode;
  startTimeMs: number;
  auth: Nullable<AuthContext>;
  idempotencyKey: Nullable<string>;
}

export interface HttpResponse<TData = unknown> {
  statusCode: number;
  headers: Record<string, string>;
  body: Nullable<ApiEnvelope<TData>>;
  rawBody?: string;
}

export type NextFunction = () => Promise<void>;
export type MiddlewareFn = (req: HttpRequest, res: HttpResponse, next: NextFunction) => Promise<void>;
export type RouteHandler<
  TBody = unknown,
  TData = unknown,
  TQuery extends Record<string, string | string[] | undefined> = Record<string, string | string[] | undefined>,
  TParams extends Record<string, string> = Record<string, string>,
> = (req: HttpRequest<TBody, TQuery, TParams>, res: HttpResponse<TData>) => Promise<void>;
