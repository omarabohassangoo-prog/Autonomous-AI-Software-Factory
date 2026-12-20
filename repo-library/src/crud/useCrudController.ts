import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SortDirection } from '../types/api.types.js';
import type { EntityId, Nullable } from '../types/common.types.js';
import type {
  CrudListQuery,
  CrudListResult,
  PaginationLimitOption,
  PaginationMode,
} from './crud.types.js';

export interface UseCrudControllerOptions<
  TRecord extends { readonly id: EntityId },
  TFormValues extends Record<string, string | number | boolean>,
> {
  readonly mode?: PaginationMode;
  readonly initialLimit?: PaginationLimitOption;
  readonly initialSortBy?: string;
  readonly initialSortDirection?: SortDirection;
  readonly defaultFormValues: TFormValues;
  readonly fetchList: (query: CrudListQuery) => Promise<CrudListResult<TRecord>>;
  readonly createRecord: (values: TFormValues) => Promise<TRecord>;
  readonly updateRecord: (id: EntityId, values: TFormValues) => Promise<TRecord>;
  readonly deleteRecord: (id: EntityId) => Promise<void>;
  readonly restoreRecord?: (id: EntityId) => Promise<TRecord>;
  readonly recordToFormValues: (record: TRecord) => TFormValues;
}

export function useCrudController<
  TRecord extends { readonly id: EntityId },
  TFormValues extends Record<string, string | number | boolean>,
>(options: UseCrudControllerOptions<TRecord, TFormValues>) {
  const mode: PaginationMode = options.mode ?? 'offset';
  const [limit, setLimitState] = useState<PaginationLimitOption>(options.initialLimit ?? 10);
  const [offset, setOffset] = useState<number>(0);
  const [cursor, setCursor] = useState<Nullable<string>>(null);
  const [direction, setDirection] = useState<'next' | 'prev' | 'initial'>('initial');
  const [cursorHistory, setCursorHistory] = useState<ReadonlyArray<Nullable<string>>>([]);
  const [search, setSearchState] = useState<string>('');
  const [sortBy, setSortBy] = useState<Nullable<string>>(options.initialSortBy ?? null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(
    options.initialSortDirection ?? 'desc',
  );
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [includeDeleted, setIncludeDeleted] = useState<boolean>(false);

  const [items, setItems] = useState<ReadonlyArray<TRecord>>([]);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [hasNext, setHasNext] = useState<boolean>(false);
  const [hasPrev, setHasPrev] = useState<boolean>(false);
  const [nextCursor, setNextCursor] = useState<Nullable<string>>(null);
  const [prevCursor, setPrevCursor] = useState<Nullable<string>>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<Nullable<string>>(null);
  const [selectedIds, setSelectedIds] = useState<Set<EntityId>>(new Set());

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingRecord, setEditingRecord] = useState<Nullable<TRecord>>(null);
  const [deletingRecord, setDeletingRecord] = useState<Nullable<TRecord>>(null);
  const [formValues, setFormValues] = useState<TFormValues>(options.defaultFormValues);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const fetchSeqRef = useRef<number>(0);

  const query = useMemo<CrudListQuery>(
    () => ({
      mode,
      limit,
      offset,
      cursor,
      direction,
      search,
      sortBy,
      sortDirection,
      filters,
      includeDeleted,
    }),
    [mode, limit, offset, cursor, direction, search, sortBy, sortDirection, filters, includeDeleted],
  );

  const reload = useCallback(async (): Promise<void> => {
    const seq = fetchSeqRef.current + 1;
    fetchSeqRef.current = seq;
    setLoading(true);
    setError(null);
    try {
      const result = await options.fetchList(query);
      if (fetchSeqRef.current !== seq) return;
      setItems(result.items);
      setTotalItems(result.totalItems);
      setHasNext(result.hasNext);
      setHasPrev(result.hasPrev);
      setNextCursor(result.nextCursor);
      setPrevCursor(result.prevCursor);
      setSelectedIds(new Set());
    } catch {
      if (fetchSeqRef.current !== seq) return;
      setError('تعذر تحميل البيانات من الخادم. يرجى المحاولة مرة أخرى.');
    } finally {
      if (fetchSeqRef.current === seq) setLoading(false);
    }
  }, [options.fetchList, query]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const setLimit = useCallback((newLimit: PaginationLimitOption): void => {
    setLimitState(newLimit);
    setOffset(0);
    setCursor(null);
    setCursorHistory([]);
    setDirection('initial');
  }, []);

  const goNext = useCallback((): void => {
    if (!hasNext) return;
    if (mode === 'cursor') {
      setCursorHistory((prev) => [...prev, cursor]);
      setCursor(nextCursor);
    } else {
      setOffset((prev) => prev + limit);
    }
    setDirection('next');
  }, [hasNext, mode, cursor, nextCursor, limit]);

  const goPrev = useCallback((): void => {
    if (!hasPrev) return;
    if (mode === 'cursor') {
      const previous = cursorHistory[cursorHistory.length - 1] ?? prevCursor;
      setCursorHistory((prev) => prev.slice(0, -1));
      setCursor(previous ?? null);
    } else {
      setOffset((prev) => Math.max(0, prev - limit));
    }
    setDirection('prev');
  }, [hasPrev, mode, cursorHistory, prevCursor, limit]);

  const setSearch = useCallback((value: string): void => {
    setSearchState(value);
    setOffset(0);
    setCursor(null);
    setCursorHistory([]);
    setDirection('initial');
  }, []);

  const setFilter = useCallback((key: string, value: string): void => {
    setFilters((prev) => {
      const next = { ...prev };
      if (!value) delete next[key];
      else next[key] = value;
      return next;
    });
    setOffset(0);
    setCursor(null);
    setCursorHistory([]);
    setDirection('initial');
  }, []);

  const toggleSort = useCallback((columnKey: string): void => {
    setSortBy((prev) => {
      if (prev === columnKey) {
        setSortDirection((dir) => (dir === 'asc' ? 'desc' : 'asc'));
        return prev;
      }
      setSortDirection('asc');
      return columnKey;
    });
    setOffset(0);
    setCursor(null);
    setCursorHistory([]);
    setDirection('initial');
  }, []);

  const toggleSelectRow = useCallback((id: EntityId): void => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback((): void => {
    setSelectedIds((prev) => {
      if (prev.size === items.length && items.length > 0) return new Set();
      return new Set(items.map((item) => item.id));
    });
  }, [items]);

  const openCreateModal = useCallback((): void => {
    setEditingRecord(null);
    setFormValues(options.defaultFormValues);
    setModalMode('create');
  }, [options.defaultFormValues]);

  const openEditModal = useCallback(
    (record: TRecord): void => {
      setEditingRecord(record);
      setFormValues(options.recordToFormValues(record));
      setModalMode('edit');
    },
    [options.recordToFormValues],
  );

  const closeFormModal = useCallback((): void => {
    setModalMode(null);
    setEditingRecord(null);
  }, []);

  const submitForm = useCallback(async (): Promise<void> => {
    setSubmitting(true);
    setError(null);
    try {
      if (modalMode === 'edit' && editingRecord) {
        await options.updateRecord(editingRecord.id, formValues);
      } else {
        await options.createRecord(formValues);
      }
      setModalMode(null);
      setEditingRecord(null);
      await reload();
    } catch {
      setError('تعذر حفظ السجل. تأكد من صحة الحقول والصلاحيات.');
    } finally {
      setSubmitting(false);
    }
  }, [modalMode, editingRecord, formValues, options.createRecord, options.updateRecord, reload]);

  const confirmDelete = useCallback(async (): Promise<void> => {
    if (!deletingRecord) return;
    setSubmitting(true);
    setError(null);
    try {
      await options.deleteRecord(deletingRecord.id);
      setDeletingRecord(null);
      await reload();
    } catch {
      setError('تعذر حذف السجل. قد لا تملك الصلاحية المطلوبة.');
    } finally {
      setSubmitting(false);
    }
  }, [deletingRecord, options.deleteRecord, reload]);

  const restoreById = useCallback(
    async (id: EntityId): Promise<void> => {
      if (!options.restoreRecord) return;
      setSubmitting(true);
      setError(null);
      try {
        await options.restoreRecord(id);
        await reload();
      } catch {
        setError('تعذر استعادة السجل المحذوف.');
      } finally {
        setSubmitting(false);
      }
    },
    [options.restoreRecord, reload],
  );

  const selectedRecords = useMemo(
    () => items.filter((item) => selectedIds.has(item.id)),
    [items, selectedIds],
  );

  return {
    items,
    totalItems,
    limit,
    offset,
    hasNext,
    hasPrev,
    search,
    sortBy,
    sortDirection,
    filters,
    includeDeleted,
    loading,
    error,
    selectedIds,
    selectedRecords,
    modalMode,
    editingRecord,
    deletingRecord,
    formValues,
    submitting,
    setLimit,
    goNext,
    goPrev,
    setSearch,
    setFilter,
    setIncludeDeleted,
    toggleSort,
    toggleSelectRow,
    toggleSelectAll,
    openCreateModal,
    openEditModal,
    closeFormModal,
    setFormValues,
    submitForm,
    setDeletingRecord,
    confirmDelete,
    restoreById,
    reload,
  };
}
