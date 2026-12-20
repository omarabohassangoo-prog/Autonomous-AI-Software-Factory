import { NotFoundError } from '../core/errors.js';
import type { EntityId } from '../types/common.types.js';
import type {
  LookupOption,
  LookupQueryRequest,
  LookupQueryResponse,
  LookupResolver,
} from './lookup.types.js';

interface CacheEntry {
  readonly options: ReadonlyArray<LookupOption>;
  readonly expiresAtMs: number;
}

export class LookupService {
  private readonly resolvers = new Map<string, LookupResolver>();
  private readonly cache = new Map<string, CacheEntry>();
  private readonly cacheTtlMs: number;

  constructor(cacheTtlMs = 30_000) {
    this.cacheTtlMs = cacheTtlMs;
  }

  public registerResolver(lookupKey: string, resolver: LookupResolver): void {
    this.resolvers.set(lookupKey, resolver);
  }

  public invalidateCache(lookupKey?: string): void {
    if (!lookupKey) {
      this.cache.clear();
      return;
    }
    for (const key of this.cache.keys()) {
      if (key.startsWith(`${lookupKey}:`)) {
        this.cache.delete(key);
      }
    }
  }

  public async query(request: LookupQueryRequest): Promise<LookupQueryResponse> {
    const resolver = this.resolvers.get(request.lookupKey);
    if (!resolver) {
      throw new NotFoundError(`Lookup resolver "${request.lookupKey}"`, 'مصدر بيانات الحقل المرجعي');
    }

    const safeLimit = Math.min(Math.max(1, request.limit), 100);
    const cacheKey = `${request.lookupKey}:${request.search.trim().toLowerCase()}:${request.parentField ?? ''}:${request.parentValue ?? ''}:${(request.includeIds ?? []).join(',')}:${safeLimit}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAtMs > Date.now()) {
      return {
        lookupKey: request.lookupKey,
        options: cached.options,
        totalMatched: cached.options.length,
      };
    }

    const rawOptions = await resolver.resolve({ ...request, limit: safeLimit });
    const filteredByParent = request.parentValue
      ? rawOptions.filter((opt) => !opt.parentValue || opt.parentValue === request.parentValue)
      : rawOptions;

    const search = request.search.trim().toLowerCase();
    const matched = search
      ? filteredByParent.filter(
          (opt) =>
            opt.labelAr.toLowerCase().includes(search) ||
            (opt.subtitleAr?.toLowerCase().includes(search) ?? false),
        )
      : filteredByParent;

    const capped = matched.slice(0, safeLimit);

    // Ensure currently selected archived IDs always resolve a fallback label
    const resolvedOptions: LookupOption[] = [...capped];
    const presentIds = new Set<EntityId>(capped.map((opt) => opt.value));
    for (const id of request.includeIds ?? []) {
      if (presentIds.has(id)) continue;
      const archived = rawOptions.find((opt) => opt.value === id);
      if (archived) {
        resolvedOptions.push({
          ...archived,
          archived: true,
          labelAr: archived.labelAr.includes('(مؤرشف)')
            ? archived.labelAr
            : `${archived.labelAr} (مؤرشف)`,
        });
      } else {
        resolvedOptions.push({
          value: id,
          labelAr: `سجل مؤرشف (#${id.slice(0, 8)})`,
          archived: true,
        });
      }
    }

    this.cache.set(cacheKey, {
      options: resolvedOptions,
      expiresAtMs: Date.now() + this.cacheTtlMs,
    });

    return {
      lookupKey: request.lookupKey,
      options: resolvedOptions,
      totalMatched: matched.length,
    };
  }
}
