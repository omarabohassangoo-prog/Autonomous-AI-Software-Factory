/**
 * Generic LookupField component (Arabic RTL).
 * Features async autocomplete, debounce, dependent/cascading parent reset,
 * multi-select chips, client caching, and fallback labels for archived records.
 */
import React, { useEffect, useRef, useState } from 'react';
import type { EntityId, Nullable } from '../types/common.types.js';
import type { LookupOption, LookupQueryRequest } from './lookup.types.js';

export interface LookupFieldProps {
  readonly labelAr: string;
  readonly lookupKey: string;
  readonly value: ReadonlyArray<EntityId>;
  readonly onChange: (nextValues: ReadonlyArray<EntityId>) => void;
  readonly fetchOptions: (request: LookupQueryRequest) => Promise<ReadonlyArray<LookupOption>>;
  readonly multiple?: boolean;
  readonly parentField?: string;
  readonly parentValue?: Nullable<EntityId>;
  readonly placeholderAr?: string;
  readonly debounceMs?: number;
  readonly limit?: number;
  readonly disabled?: boolean;
}

export const LookupField: React.FC<LookupFieldProps> = ({
  labelAr,
  lookupKey,
  value,
  onChange,
  fetchOptions,
  multiple = false,
  parentField,
  parentValue = null,
  placeholderAr = 'ابحث واختر...',
  debounceMs = 280,
  limit = 20,
  disabled = false,
}) => {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState<ReadonlyArray<LookupOption>>([]);
  const [knownLabels, setKnownLabels] = useState<Record<EntityId, LookupOption>>({});

  const cacheRef = useRef<Map<string, ReadonlyArray<LookupOption>>>(new Map());
  const requestSeqRef = useRef<number>(0);
  const prevParentRef = useRef<Nullable<EntityId>>(parentValue);

  // Reset selected values when a dependent cascading parent changes
  useEffect(() => {
    if (parentField && prevParentRef.current !== parentValue) {
      prevParentRef.current = parentValue;
      cacheRef.current.clear();
      if (value.length > 0) onChange([]);
    }
  }, [parentField, parentValue, value, onChange]);

  useEffect(() => {
    if (!open && value.length === 0) return;

    const timer = window.setTimeout(() => {
      const cacheKey = `${lookupKey}:${search.trim().toLowerCase()}:${parentValue ?? ''}:${value.join(',')}`;
      const cached = cacheRef.current.get(cacheKey);
      if (cached) {
        setOptions(cached);
        setKnownLabels((prev) => {
          const next = { ...prev };
          for (const opt of cached) next[opt.value] = opt;
          return next;
        });
        return;
      }

      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      setLoading(true);

      fetchOptions({
        lookupKey,
        search,
        parentField,
        parentValue,
        includeIds: value,
        limit,
      })
        .then((result) => {
          if (requestSeqRef.current !== seq) return;
          cacheRef.current.set(cacheKey, result);
          setOptions(result);
          setKnownLabels((prev) => {
            const next = { ...prev };
            for (const opt of result) next[opt.value] = opt;
            return next;
          });
        })
        .catch(() => {
          if (requestSeqRef.current === seq) setOptions([]);
        })
        .finally(() => {
          if (requestSeqRef.current === seq) setLoading(false);
        });
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [open, search, lookupKey, parentField, parentValue, value, limit, debounceMs, fetchOptions]);

  const selectOption = (opt: LookupOption): void => {
    if (multiple) {
      if (value.includes(opt.value)) {
        onChange(value.filter((id) => id !== opt.value));
      } else {
        onChange([...value, opt.value]);
      }
    } else {
      onChange([opt.value]);
      setOpen(false);
      setSearch('');
    }
  };

  const removeId = (id: EntityId): void => {
    onChange(value.filter((v) => v !== id));
  };

  const isParentRequiredMissing = Boolean(parentField) && !parentValue;

  return (
    <div dir="rtl" className="relative space-y-1.5">
      <label className="block text-xs font-semibold text-[var(--color-text)]">{labelAr}</label>

      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((id) => {
            const info = knownLabels[id];
            const displayLabel = info?.labelAr ?? `سجل مؤرشف (#${id.slice(0, 8)})`;
            const isArchived = info ? Boolean(info.archived) : true;
            return (
              <span
                key={id}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs ${
                  isArchived
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-800'
                    : 'border-[var(--color-border)] bg-[var(--color-surface-alt)] text-[var(--color-text)]'
                }`}
              >
                <span>{displayLabel}</span>
                {!disabled && (
                  <button
                    type="button"
                    aria-label={`إزالة ${displayLabel}`}
                    onClick={() => removeId(id)}
                    className="font-bold opacity-70 hover:opacity-100"
                  >
                    ×
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}

      <input
        type="text"
        disabled={disabled || isParentRequiredMissing}
        value={search}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setSearch(e.target.value);
          setOpen(true);
        }}
        placeholder={isParentRequiredMissing ? 'اختر الحقل المرتبط أولًا...' : placeholderAr}
        className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)] disabled:opacity-50"
      />

      {open && !disabled && !isParentRequiredMissing && (
        <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] shadow-lg">
          {loading ? (
            <p className="p-3 text-center text-xs text-[var(--color-text-muted)]">جارٍ البحث...</p>
          ) : options.length === 0 ? (
            <p className="p-3 text-center text-xs text-[var(--color-text-muted)]">
              لا توجد نتائج مطابقة.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)]">
              {options.map((opt) => {
                const selected = value.includes(opt.value);
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      onClick={() => selectOption(opt)}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-xs transition ${
                        selected
                          ? 'bg-[var(--color-surface-alt)] font-bold text-[var(--color-primary)]'
                          : 'text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate">
                          {opt.labelAr}
                          {opt.archived ? ' · مؤرشف' : ''}
                        </span>
                        {opt.subtitleAr && (
                          <span className="block truncate text-[10px] text-[var(--color-text-muted)]">
                            {opt.subtitleAr}
                          </span>
                        )}
                      </span>
                      {selected && <span className="shrink-0">✓</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t border-[var(--color-border)] px-3 py-1.5 text-end">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[11px] font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
