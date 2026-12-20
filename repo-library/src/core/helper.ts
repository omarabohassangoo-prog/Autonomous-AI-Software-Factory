import crypto from 'node:crypto';
import type {
  ApiErrorEnvelope,
  ApiErrorPayload,
  ApiMeta,
  ApiSuccessEnvelope,
  FilterCriterion,
  ListQueryParams,
  PaginationMeta,
  SortDirection,
} from '../types/api.types.js';
import type { IsoDateString, JsonObject, LocaleCode } from '../types/common.types.js';

export function nowIso(): IsoDateString {
  return new Date().toISOString();
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
}

export function generateSecureToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString('base64url');
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function hmacSha256Hex(input: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(input, 'utf8').digest('hex');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local.length <= 2 ? local.charAt(0) : local.slice(0, 2)}***@${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, '');
  return digits.length <= 4 ? '****' : `${digits.slice(0, 3)}****${digits.slice(-2)}`;
}

export function buildPaginationMeta(page: number, perPage: number, totalItems: number): PaginationMeta {
  const safePerPage = Math.max(1, perPage);
  const totalPages = Math.max(1, Math.ceil(totalItems / safePerPage));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return { page: safePage, perPage: safePerPage, totalItems, totalPages, hasNextPage: safePage < totalPages, hasPrevPage: safePage > 1 };
}

export function parseListQuery(
  query: Record<string, string | string[] | undefined>,
  defaultPageSize = 20,
  maxPageSize = 100,
): ListQueryParams {
  const readSingle = (key: string): string | undefined => {
    const val = query[key];
    return Array.isArray(val) ? val[0] : val;
  };
  const rawPage = Number.parseInt(readSingle('page') ?? '1', 10);
  const rawPerPage = Number.parseInt(readSingle('per_page') ?? String(defaultPageSize), 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const perPage = Number.isFinite(rawPerPage) && rawPerPage > 0 ? Math.min(rawPerPage, maxPageSize) : defaultPageSize;
  const sortDirection: SortDirection = readSingle('sort_dir')?.toLowerCase() === 'asc' ? 'asc' : 'desc';
  const filters: FilterCriterion[] = [];
  for (const [key, val] of Object.entries(query)) {
    if (!key.startsWith('filter[')) continue;
    const field = key.slice(7, -1).trim();
    const rawValue = Array.isArray(val) ? val[0] : val;
    if (field && rawValue !== undefined && rawValue !== '') {
      filters.push({ field, operator: 'eq', value: rawValue });
    }
  }
  return { page, perPage, search: readSingle('search')?.trim() || undefined, sortBy: readSingle('sort_by')?.trim() || undefined, sortDirection, filters };
}

export function buildApiMeta(params: {
  requestId: string;
  correlationId: string;
  apiVersion: string;
  locale: LocaleCode;
  pagination?: PaginationMeta;
  extra?: JsonObject;
}): ApiMeta {
  return {
    requestId: params.requestId,
    correlationId: params.correlationId,
    apiVersion: params.apiVersion,
    timestamp: nowIso(),
    locale: params.locale,
    ...(params.pagination ? { pagination: params.pagination } : {}),
    ...(params.extra ? { extra: params.extra } : {}),
  };
}

export function successEnvelope<TData>(data: TData, meta: ApiMeta): ApiSuccessEnvelope<TData> {
  return { success: true, data, error: null, meta };
}

export function errorEnvelope(error: ApiErrorPayload, meta: ApiMeta): ApiErrorEnvelope {
  return { success: false, data: null, error, meta };
}
