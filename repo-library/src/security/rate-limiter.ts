import type { MiddlewareFn } from '../types/api.types.js';
import { RateLimitError } from '../core/errors.js';

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly limit: number;
  readonly remaining: number;
  readonly resetEpochSeconds: number;
  readonly retryAfterSeconds: number;
}

export interface RateLimitStore {
  hit(key: string, windowMs: number, maxRequests: number, nowMs: number): Promise<RateLimitResult>;
}

export class InMemoryRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, number[]>();
  public async hit(key: string, windowMs: number, maxRequests: number, nowMs: number): Promise<RateLimitResult> {
    const active = (this.buckets.get(key) ?? []).filter((ts) => ts > nowMs - windowMs);
    if (active.length >= maxRequests) {
      const resetMs = (active[0] ?? nowMs) + windowMs;
      this.buckets.set(key, active);
      return { allowed: false, limit: maxRequests, remaining: 0, resetEpochSeconds: Math.ceil(resetMs / 1000), retryAfterSeconds: Math.max(1, Math.ceil((resetMs - nowMs) / 1000)) };
    }
    active.push(nowMs);
    this.buckets.set(key, active);
    return { allowed: true, limit: maxRequests, remaining: Math.max(0, maxRequests - active.length), resetEpochSeconds: Math.ceil(((active[0] ?? nowMs) + windowMs) / 1000), retryAfterSeconds: 0 };
  }
}

export function createRateLimitMiddleware(options: { windowSeconds: number; maxRequests: number; keyPrefix?: string; store?: RateLimitStore }): MiddlewareFn {
  const store = options.store ?? new InMemoryRateLimitStore();
  const windowMs = Math.max(1_000, options.windowSeconds * 1000);
  const prefix = options.keyPrefix ?? 'rl';
  return async (req, res, next) => {
    const result = await store.hit(`${prefix}:${req.auth?.userId ?? req.ip}`, windowMs, options.maxRequests, Date.now());
    res.headers['X-RateLimit-Limit'] = String(result.limit);
    res.headers['X-RateLimit-Remaining'] = String(result.remaining);
    res.headers['X-RateLimit-Reset'] = String(result.resetEpochSeconds);
    if (!result.allowed) throw new RateLimitError(result.retryAfterSeconds);
    await next();
  };
}
