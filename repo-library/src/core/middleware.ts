import type { ApiEnvelope, MiddlewareFn } from '../types/api.types.js';
import type { LocaleCode } from '../types/common.types.js';
import { RateLimitError, toAppError } from './errors.js';
import { buildApiMeta, errorEnvelope, generateId } from './helper.js';
import { validateOrThrow, type Validator } from './validation.js';

export function correlationMiddleware(apiVersion: string): MiddlewareFn {
  return async (req, res, next) => {
    const incomingLocale = req.headers['accept-language']?.toLowerCase() ?? '';
    const locale: LocaleCode = incomingLocale.startsWith('en') ? 'en' : 'ar';
    req.requestId = req.headers['x-request-id']?.trim() || generateId('req');
    req.correlationId = req.headers['x-correlation-id']?.trim() || req.requestId;
    req.locale = locale;
    req.idempotencyKey = req.headers['idempotency-key']?.trim() || null;
    req.startTimeMs = Date.now();
    res.headers['X-Request-Id'] = req.requestId;
    res.headers['X-Correlation-Id'] = req.correlationId;
    res.headers['X-API-Version'] = apiVersion;
    res.headers['Content-Language'] = locale;
    await next();
  };
}

export function securityHeadersMiddleware(): MiddlewareFn {
  return async (_req, res, next) => {
    res.headers['X-Content-Type-Options'] = 'nosniff';
    res.headers['X-Frame-Options'] = 'DENY';
    res.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin';
    res.headers['Permissions-Policy'] = 'camera=(), microphone=(), geolocation=()';
    res.headers['Cache-Control'] = 'private, no-store';
    await next();
  };
}

export function corsMiddleware(allowedOrigins: ReadonlyArray<string>): MiddlewareFn {
  const allowSet = new Set(allowedOrigins);
  return async (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowSet.has(origin)) {
      res.headers['Access-Control-Allow-Origin'] = origin;
      res.headers['Access-Control-Allow-Credentials'] = 'true';
      res.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization, X-Request-Id, X-Correlation-Id, X-CSRF-Token, Idempotency-Key';
      res.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
      res.headers.Vary = 'Origin';
    }
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.body = null;
      return;
    }
    await next();
  };
}

export function errorHandlerMiddleware(apiVersion: string): MiddlewareFn {
  return async (req, res, next) => {
    try {
      await next();
    } catch (rawError) {
      const appError = toAppError(rawError);
      res.statusCode = appError.statusCode;
      if (appError instanceof RateLimitError) res.headers['Retry-After'] = String(appError.retryAfterSeconds);
      const meta = buildApiMeta({ requestId: req.requestId || generateId('req'), correlationId: req.correlationId || req.requestId || generateId('cor'), apiVersion, locale: req.locale || 'ar' });
      res.body = errorEnvelope(appError.toPayload(meta.requestId), meta);
    }
  };
}

export function validateBodyMiddleware<TBody>(validator: Validator<TBody>): MiddlewareFn {
  return async (req, _res, next) => {
    (req as { body: TBody }).body = validateOrThrow(validator, req.body, 'body');
    await next();
  };
}

export interface IdempotencyStore {
  get(key: string): Promise<{ statusCode: number; body: ApiEnvelope<unknown> } | null>;
  set(key: string, value: { statusCode: number; body: ApiEnvelope<unknown> }, ttlSeconds: number): Promise<void>;
}

export class InMemoryIdempotencyStore implements IdempotencyStore {
  private readonly cache = new Map<string, { statusCode: number; body: ApiEnvelope<unknown>; expiresAtMs: number }>();
  public async get(key: string) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAtMs) {
      this.cache.delete(key);
      return null;
    }
    return { statusCode: entry.statusCode, body: entry.body };
  }
  public async set(key: string, value: { statusCode: number; body: ApiEnvelope<unknown> }, ttlSeconds: number) {
    this.cache.set(key, { ...value, expiresAtMs: Date.now() + ttlSeconds * 1000 });
  }
}

export function idempotencyMiddleware(store: IdempotencyStore, ttlSeconds: number): MiddlewareFn {
  return async (req, res, next) => {
    if ((req.method !== 'POST' && req.method !== 'PUT' && req.method !== 'PATCH') || !req.idempotencyKey) {
      await next();
      return;
    }
    const scopedKey = `${req.method}:${req.path}:${req.auth?.userId ?? 'anon'}:${req.idempotencyKey}`;
    const cached = await store.get(scopedKey);
    if (cached) {
      res.statusCode = cached.statusCode;
      res.body = cached.body;
      res.headers['X-Idempotency-Replayed'] = 'true';
      return;
    }
    await next();
    if (res.body && res.statusCode < 500) {
      await store.set(scopedKey, { statusCode: res.statusCode, body: res.body }, ttlSeconds);
    }
  };
}

export async function runMiddlewareChain(
  middlewares: ReadonlyArray<MiddlewareFn>,
  req: Parameters<MiddlewareFn>[0],
  res: Parameters<MiddlewareFn>[1],
  finalHandler: () => Promise<void>,
): Promise<void> {
  let index = -1;
  const dispatch = async (cursor: number): Promise<void> => {
    if (cursor <= index) throw new Error('Middleware next() called multiple times.');
    index = cursor;
    if (cursor === middlewares.length) return finalHandler();
    await middlewares[cursor](req, res, () => dispatch(cursor + 1));
  };
  await dispatch(0);
}
