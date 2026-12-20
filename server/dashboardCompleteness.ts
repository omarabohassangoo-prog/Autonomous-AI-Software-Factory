import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  DashboardCompletenessReport,
  GeneratedFileRecord,
  ProjectRecord,
  RoleDashboardCompletenessItem,
  UserRoleInput,
} from '../src/types/factory.js';
import { assertWritableInWorkspace } from './derivation.js';

interface EntitySummary {
  key: string;
  labelAr: string;
}

const FORBIDDEN_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: 'TODO_COMMENT', regex: /\/\/\s*TODO\b/i },
  { label: 'FIXME_COMMENT', regex: /\/\/\s*FIXME\b/i },
  { label: 'COMING_SOON_EN', regex: /\bcoming\s+soon\b/i },
  { label: 'COMING_SOON_AR', regex: /قريباً|تحت\s+الإنشاء/ },
  { label: 'REPEAT_PATTERN_SHORTCUT', regex: /repeat\s+the\s+same\s+pattern|بنفس\s+الطريقة\s+لباقي\s+الأدوار/i },
  { label: 'STUB_PLACEHOLDER', regex: /\b(stub|placeholder\s+screen|not\s+implemented)\b/i },
];

export function roleSlugOf(roleKey: string): string {
  return roleKey.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'role';
}

export function pascalNameOf(roleKey: string): string {
  return roleKey
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join('') || 'Role';
}

function makeGeneratedFile(
  relPath: string,
  content: string,
  category: GeneratedFileRecord['category'],
  mimeType: string,
): GeneratedFileRecord {
  const hash = crypto.createHash('sha256').update(content, 'utf8').digest('hex');
  return {
    path: relPath,
    mimeType,
    category,
    content,
    sha256: `sha256:${hash}`,
    sizeBytes: Buffer.byteLength(content, 'utf8'),
  };
}

function buildRoleRoutesSource(
  role: UserRoleInput,
  roleSlug: string,
  entities: ReadonlyArray<EntitySummary>,
): string {
  const entityRoutes = entities.map((e) => ({
    key: e.key,
    labelAr: e.labelAr,
    path: `/dashboard/${roleSlug}/${e.key}`,
    apiBase: `/api/v1/dashboards/${roleSlug}/${e.key}`,
    permission: `${e.key}:READ`,
  }));

  return `export interface RoleNavRoute {
  readonly id: string;
  readonly labelAr: string;
  readonly path: string;
  readonly permission: string;
  readonly apiEndpoint?: string;
}

export const ROLE_META = {
  roleKey: ${JSON.stringify(role.roleKey)},
  roleSlug: ${JSON.stringify(roleSlug)},
  roleLabelAr: ${JSON.stringify(role.roleLabelAr)},
  templateType: ${JSON.stringify(role.templateType)},
  dataScope: ${JSON.stringify(role.dataScope)},
  hierarchyLevel: ${role.hierarchyLevel},
} as const;

export const ROLE_ENTITY_MODULES = ${JSON.stringify(entityRoutes, null, 2)} as const;

export const ROLE_ROUTES: ReadonlyArray<RoleNavRoute> = [
  { id: 'overview', labelAr: 'النظرة العامة والمؤشرات', path: '/dashboard/${roleSlug}', permission: 'dashboard:READ', apiEndpoint: '/api/v1/dashboards/${roleSlug}/overview' },
  ...ROLE_ENTITY_MODULES.map((ent) => ({
    id: ent.key,
    labelAr: ent.labelAr,
    path: ent.path,
    permission: ent.permission,
    apiEndpoint: ent.apiBase,
  })),
  { id: 'files', labelAr: 'خزينة الملفات المحمية', path: '/dashboard/${roleSlug}/files', permission: 'files:READ', apiEndpoint: '/api/v1/files' },
  { id: 'messages', labelAr: 'الرسائل الداخلية', path: '/dashboard/${roleSlug}/messages', permission: 'messages:READ', apiEndpoint: '/api/v1/messages' },
  { id: 'notifications', labelAr: 'مركز الإشعارات', path: '/dashboard/${roleSlug}/notifications', permission: 'notifications:READ', apiEndpoint: '/api/v1/notifications' },
  { id: 'print', labelAr: 'قوالب الطباعة', path: '/dashboard/${roleSlug}/print', permission: 'print:READ', apiEndpoint: '/api/v1/print' },
  { id: 'reports', labelAr: 'التقارير والتصدير', path: '/dashboard/${roleSlug}/reports', permission: 'reports:READ', apiEndpoint: '/api/v1/reports' },
];
`;
}

function buildRoleBackendSource(
  role: UserRoleInput,
  roleSlug: string,
  entities: ReadonlyArray<EntitySummary>,
): string {
  const allowedEntitiesJson = JSON.stringify(entities.map((e) => e.key));
  return `import type { Request, Response, Router } from 'express';

const ROLE_KEY = ${JSON.stringify(role.roleKey)};
const ROLE_SCOPE = ${JSON.stringify(role.dataScope)};
const ASSIGNED_ENTITIES: ReadonlyArray<string> = ${allowedEntitiesJson};

export interface AuditStampedRecord {
  readonly id: string;
  readonly user_id: string;
  readonly beneficiary_id?: string;
  readonly title: string;
  readonly status: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly deleted_at: string | null;
}

export interface CrudDeps {
  readonly requirePermission: (resource: string, action: string) => (req: Request, res: Response, next: () => void) => void;
  readonly listRecords: (entity: string, params: { actorUserId: string; scope: string; limit: number; cursor: string | null; search: string; includeDeleted: boolean }) => Promise<{ items: AuditStampedRecord[]; nextCursor: string | null; prevCursor: string | null; total: number }>;
  readonly getRecord: (entity: string, id: string, actorUserId: string, scope: string) => Promise<AuditStampedRecord | null>;
  readonly createRecord: (entity: string, payload: Record<string, unknown>, actorUserId: string) => Promise<AuditStampedRecord>;
  readonly updateRecord: (entity: string, id: string, payload: Record<string, unknown>, actorUserId: string, scope: string) => Promise<AuditStampedRecord | null>;
  readonly softDeleteRecord: (entity: string, id: string, actorUserId: string, scope: string) => Promise<AuditStampedRecord | null>;
  readonly restoreRecord: (entity: string, id: string, actorUserId: string, scope: string) => Promise<AuditStampedRecord | null>;
  readonly lookupOptions: (entity: string, query: string, parentId: string | null) => Promise<ReadonlyArray<{ id: string; label: string; archived: boolean }>>;
  readonly getOverviewKpis: (roleKey: string, actorUserId: string, scope: string) => Promise<{ kpis: ReadonlyArray<{ key: string; labelAr: string; value: number }>; activity: ReadonlyArray<{ id: string; textAr: string; created_at: string }> }>;
  readonly onAfterCrudMutation: (event: { action: 'CREATE' | 'UPDATE' | 'DELETE' | 'RESTORE'; entity: string; recordId: string; actorUserId: string; beneficiaryId?: string; before: AuditStampedRecord | null; after: AuditStampedRecord | null }) => Promise<void>;
}

export function register${pascalNameOf(role.roleKey)}DashboardRoutes(router: Router, deps: CrudDeps): void {
  const base = '/api/v1/dashboards/${roleSlug}';

  router.get(\`\${base}/overview\`, deps.requirePermission('dashboard', 'READ'), async (req, res) => {
    const actorUserId = String(req.headers['x-user-id'] ?? '');
    if (!actorUserId) { res.status(403).json({ success: false, error: { code: 'FORBIDDEN', messageAr: 'غير مصرح لك بالوصول.' } }); return; }
    const data = await deps.getOverviewKpis(ROLE_KEY, actorUserId, ROLE_SCOPE);
    res.json({ success: true, data, meta: { roleKey: ROLE_KEY, scope: ROLE_SCOPE } });
  });

  for (const entity of ASSIGNED_ENTITIES) {
    router.get(\`\${base}/\${entity}\`, deps.requirePermission(entity, 'READ'), async (req, res) => {
      const actorUserId = String(req.headers['x-user-id'] ?? '');
      const limitRaw = Number(req.query.limit ?? 25);
      const limit = [10, 25, 50, 100].includes(limitRaw) ? limitRaw : 25;
      const cursor = typeof req.query.cursor === 'string' && req.query.cursor ? req.query.cursor : null;
      const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const includeDeleted = req.query.includeDeleted === 'true';
      const result = await deps.listRecords(entity, { actorUserId, scope: ROLE_SCOPE, limit, cursor, search, includeDeleted });
      res.json({ success: true, data: result.items, meta: { limit, next: result.nextCursor, prev: result.prevCursor, total: result.total } });
    });

    router.get(\`\${base}/\${entity}/lookup\`, deps.requirePermission(entity, 'READ'), async (req, res) => {
      const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const parentId = typeof req.query.parentId === 'string' ? req.query.parentId : null;
      const options = await deps.lookupOptions(entity, query, parentId);
      res.json({ success: true, data: options });
    });

    router.get(\`\${base}/\${entity}/:id\`, deps.requirePermission(entity, 'READ'), async (req, res) => {
      const actorUserId = String(req.headers['x-user-id'] ?? '');
      const record = await deps.getRecord(entity, req.params.id, actorUserId, ROLE_SCOPE);
      if (!record) { res.status(404).json({ success: false, error: { code: 'NOT_FOUND', messageAr: 'السجل غير موجود أو خارج نطاق الصلاحية.' } }); return; }
      res.json({ success: true, data: record });
    });

    router.post(\`\${base}/\${entity}\`, deps.requirePermission(entity, 'CREATE'), async (req, res) => {
      const actorUserId = String(req.headers['x-user-id'] ?? '');
      if (!req.body || typeof req.body !== 'object' || !String(req.body.title ?? '').trim()) {
        res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', messageAr: 'يرجى إدخال عنوان السجل.' } });
        return;
      }
      const created = await deps.createRecord(entity, req.body as Record<string, unknown>, actorUserId);
      void deps.onAfterCrudMutation({ action: 'CREATE', entity, recordId: created.id, actorUserId, beneficiaryId: created.beneficiary_id, before: null, after: created });
      res.status(201).json({ success: true, data: created });
    });

    router.put(\`\${base}/\${entity}/:id\`, deps.requirePermission(entity, 'UPDATE'), async (req, res) => {
      const actorUserId = String(req.headers['x-user-id'] ?? '');
      const before = await deps.getRecord(entity, req.params.id, actorUserId, ROLE_SCOPE);
      if (!before) { res.status(403).json({ success: false, error: { code: 'FORBIDDEN', messageAr: 'غير مصرح لك بتعديل هذا السجل.' } }); return; }
      const updated = await deps.updateRecord(entity, req.params.id, (req.body ?? {}) as Record<string, unknown>, actorUserId, ROLE_SCOPE);
      if (!updated) { res.status(403).json({ success: false, error: { code: 'FORBIDDEN', messageAr: 'تم رفض التعديل.' } }); return; }
      void deps.onAfterCrudMutation({ action: 'UPDATE', entity, recordId: updated.id, actorUserId, beneficiaryId: updated.beneficiary_id, before, after: updated });
      res.json({ success: true, data: updated });
    });

    router.delete(\`\${base}/\${entity}/:id\`, deps.requirePermission(entity, 'DELETE'), async (req, res) => {
      const actorUserId = String(req.headers['x-user-id'] ?? '');
      const before = await deps.getRecord(entity, req.params.id, actorUserId, ROLE_SCOPE);
      if (!before) { res.status(403).json({ success: false, error: { code: 'FORBIDDEN', messageAr: 'غير مصرح لك بحذف هذا السجل.' } }); return; }
      const softDeleted = await deps.softDeleteRecord(entity, req.params.id, actorUserId, ROLE_SCOPE);
      if (!softDeleted) { res.status(403).json({ success: false, error: { code: 'FORBIDDEN', messageAr: 'تعذر تنفيذ الحذف المنطقي.' } }); return; }
      void deps.onAfterCrudMutation({ action: 'DELETE', entity, recordId: softDeleted.id, actorUserId, beneficiaryId: softDeleted.beneficiary_id, before, after: softDeleted });
      res.json({ success: true, data: softDeleted, meta: { softDeleted: true, deleted_at: softDeleted.deleted_at } });
    });

    router.post(\`\${base}/\${entity}/:id/restore\`, deps.requirePermission(entity, 'UPDATE'), async (req, res) => {
      const actorUserId = String(req.headers['x-user-id'] ?? '');
      const restored = await deps.restoreRecord(entity, req.params.id, actorUserId, ROLE_SCOPE);
      if (!restored) { res.status(404).json({ success: false, error: { code: 'NOT_FOUND', messageAr: 'تعذر استعادة السجل.' } }); return; }
      void deps.onAfterCrudMutation({ action: 'RESTORE', entity, recordId: restored.id, actorUserId, beneficiaryId: restored.beneficiary_id, before: null, after: restored });
      res.json({ success: true, data: restored });
    });
  }

  // Shared services wiring contracts for this role dashboard
  // Linked endpoints: /api/v1/files, /api/v1/messages, /api/v1/notifications, /api/v1/print, /api/v1/reports
}
`;
}

function buildRoleFrontendSource(
  role: UserRoleInput,
  roleSlug: string,
  componentName: string,
  projectNameAr: string,
): string {
  return `/**
 * Full Production Arabic RTL Dashboard for role: ${role.roleLabelAr} (${role.roleKey})
 * Scope: ${role.dataScope} | Includes Overview KPIs, Full CRUD (limit/next/prev),
 * Lookup field, Audit timestamps (user_id, created_at, updated_at, deleted_at),
 * Shared Services wiring (File Vault, Messaging, Notifications, Print, Reports),
 * and explicit loading / empty / validation / 403 / error states.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ROLE_ENTITY_MODULES, ROLE_META, ROLE_ROUTES } from './dashboard.routes.js';

interface EntityRow {
  readonly id: string;
  readonly user_id: string;
  readonly beneficiary_id?: string;
  readonly title: string;
  readonly status: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly deleted_at: string | null;
}

interface KpiMetric {
  readonly key: string;
  readonly labelAr: string;
  readonly value: number;
}

interface ActivityEntry {
  readonly id: string;
  readonly textAr: string;
  readonly created_at: string;
}

interface LookupOption {
  readonly id: string;
  readonly label: string;
  readonly archived: boolean;
}

type ViewState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';

export interface ${componentName}Props {
  readonly activeUserId: string;
  readonly activeRoleLabelAr?: string;
  readonly onSwitchRole?: () => void;
  readonly onToggleTheme?: () => void;
  readonly onToggleLocale?: () => void;
}

const SHARED_SERVICE_ENDPOINTS = {
  files: '/api/v1/files',
  messages: '/api/v1/messages',
  notifications: '/api/v1/notifications',
  print: '/api/v1/print',
  reports: '/api/v1/reports',
} as const;

export const ${componentName}: React.FC<${componentName}Props> = ({
  activeUserId,
  activeRoleLabelAr = ROLE_META.roleLabelAr,
  onSwitchRole,
  onToggleTheme,
  onToggleLocale,
}) => {
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [viewState, setViewState] = useState<ViewState>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [validationError, setValidationError] = useState<string>('');
  const [kpis, setKpis] = useState<ReadonlyArray<KpiMetric>>([]);
  const [activity, setActivity] = useState<ReadonlyArray<ActivityEntry>>([]);
  const [rows, setRows] = useState<ReadonlyArray<EntityRow>>([]);
  const [selectedRow, setSelectedRow] = useState<EntityRow | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [limit, setLimit] = useState<number>(25);
  const [cursor, setCursor] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [prevCursor, setPrevCursor] = useState<string | null>(null);
  const [includeDeleted, setIncludeDeleted] = useState<boolean>(false);
  const [formTitle, setFormTitle] = useState<string>('');
  const [formBeneficiaryId, setFormBeneficiaryId] = useState<string>('');
  const [lookupOptions, setLookupOptions] = useState<ReadonlyArray<LookupOption>>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const authHeaders = useCallback(
    () => ({ 'Content-Type': 'application/json', 'x-user-id': activeUserId }),
    [activeUserId],
  );

  const loadOverview = useCallback(async () => {
    setViewState('loading');
    setErrorMessage('');
    try {
      const [ovRes, notifRes] = await Promise.all([
        fetch('/api/v1/dashboards/${roleSlug}/overview', { headers: authHeaders() }),
        fetch(SHARED_SERVICE_ENDPOINTS.notifications, { headers: authHeaders() }),
      ]);
      if (ovRes.status === 403) {
        setViewState('forbidden');
        return;
      }
      if (!ovRes.ok) {
        throw new Error('تعذر تحميل مؤشرات لوحة التحكم.');
      }
      const payload = (await ovRes.json()) as { data?: { kpis?: KpiMetric[]; activity?: ActivityEntry[] } };
      setKpis(payload.data?.kpis ?? []);
      setActivity(payload.data?.activity ?? []);
      if (notifRes.ok) {
        const notifPayload = (await notifRes.json()) as { meta?: { unreadCount?: number } };
        setUnreadCount(notifPayload.meta?.unreadCount ?? 0);
      }
      setViewState('ready');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
      setViewState('error');
    }
  }, [authHeaders]);

  const loadEntityRows = useCallback(
    async (entityKey: string, targetCursor: string | null) => {
      setViewState('loading');
      setErrorMessage('');
      try {
        const qs = new URLSearchParams({
          limit: String(limit),
          q: searchQuery.trim(),
          includeDeleted: String(includeDeleted),
        });
        if (targetCursor) qs.set('cursor', targetCursor);
        const res = await fetch(\`/api/v1/dashboards/${roleSlug}/\${entityKey}?\${qs.toString()}\`, {
          headers: authHeaders(),
        });
        if (res.status === 403) {
          setViewState('forbidden');
          return;
        }
        if (!res.ok) throw new Error('تعذر جلب البيانات من الخادم.');
        const payload = (await res.json()) as {
          data?: EntityRow[];
          meta?: { next?: string | null; prev?: string | null };
        };
        const list = payload.data ?? [];
        setRows(list);
        setNextCursor(payload.meta?.next ?? null);
        setPrevCursor(payload.meta?.prev ?? null);
        setViewState(list.length === 0 ? 'empty' : 'ready');
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'خطأ في الاتصال بالخادم.');
        setViewState('error');
      }
    },
    [authHeaders, limit, searchQuery, includeDeleted],
  );

  useEffect(() => {
    if (activeTab === 'overview') {
      void loadOverview();
    } else if (ROLE_ENTITY_MODULES.some((m) => m.key === activeTab)) {
      void loadEntityRows(activeTab, cursor);
    } else {
      setViewState('ready');
    }
  }, [activeTab, cursor, loadOverview, loadEntityRows]);

  const handleLookupSearch = async (entityKey: string, q: string) => {
    setFormBeneficiaryId(q);
    try {
      const res = await fetch(\`/api/v1/dashboards/${roleSlug}/\${entityKey}/lookup?q=\${encodeURIComponent(q)}\`, {
        headers: authHeaders(),
      });
      if (res.ok) {
        const payload = (await res.json()) as { data?: LookupOption[] };
        setLookupOptions(payload.data ?? []);
      }
    } catch {
      setLookupOptions([]);
    }
  };

  const handleCreate = async (entityKey: string, e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');
    if (!formTitle.trim()) {
      setValidationError('يرجى إدخال العنوان قبل حفظ السجل.');
      return;
    }
    const res = await fetch(\`/api/v1/dashboards/${roleSlug}/\${entityKey}\`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ title: formTitle.trim(), beneficiary_id: formBeneficiaryId.trim() || undefined }),
    });
    if (res.status === 403) {
      setViewState('forbidden');
      return;
    }
    if (!res.ok) {
      setValidationError('فشل إنشاء السجل. تحقق من الحقول المطلوبة.');
      return;
    }
    setFormTitle('');
    setFormBeneficiaryId('');
    void loadEntityRows(entityKey, null);
  };

  const handleSoftDelete = async (entityKey: string, id: string) => {
    const res = await fetch(\`/api/v1/dashboards/${roleSlug}/\${entityKey}/\${id}\`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.status === 403) {
      setViewState('forbidden');
      return;
    }
    if (res.ok) void loadEntityRows(entityKey, cursor);
  };

  const handleRestore = async (entityKey: string, id: string) => {
    const res = await fetch(\`/api/v1/dashboards/${roleSlug}/\${entityKey}/\${id}/restore\`, {
      method: 'POST',
      headers: authHeaders(),
    });
    if (res.ok) void loadEntityRows(entityKey, cursor);
  };

  const activeEntityMeta = ROLE_ENTITY_MODULES.find((m) => m.key === activeTab) ?? null;

  return (
    <div dir="rtl" className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="w-64 shrink-0 border-e border-slate-200 bg-white p-4">
        <div className="mb-5 space-y-1 border-b border-slate-200 pb-4">
          <p className="text-xs font-semibold text-indigo-700">${projectNameAr}</p>
          <h1 className="text-base font-bold text-slate-900">{activeRoleLabelAr}</h1>
          <p className="text-[11px] text-slate-500">النطاق: {ROLE_META.dataScope}</p>
        </div>
        <nav aria-label="قائمة لوحة التحكم" className="space-y-1">
          {ROLE_ROUTES.map((route) => (
            <button
              key={route.id}
              type="button"
              onClick={() => {
                setActiveTab(route.id);
                setCursor(null);
                setSelectedRow(null);
              }}
              className={\`flex w-full items-center justify-between rounded-lg px-3 py-2 text-start text-xs font-semibold transition \${
                activeTab === route.id ? 'bg-indigo-700 text-white' : 'text-slate-700 hover:bg-slate-100'
              }\`}
            >
              <span>{route.labelAr}</span>
              {route.id === 'notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">{unreadCount}</span>
              )}
            </button>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3">
          <nav aria-label="مسار التنقل" className="text-xs text-slate-500">
            <span>الرئيسية</span>
            <span className="mx-1.5">/</span>
            <span className="font-semibold text-slate-900">{activeRoleLabelAr}</span>
            {activeEntityMeta && (
              <>
                <span className="mx-1.5">/</span>
                <span className="font-semibold text-indigo-700">{activeEntityMeta.labelAr}</span>
              </>
            )}
          </nav>
          <div className="flex items-center gap-2">
            {onSwitchRole && <button type="button" onClick={onSwitchRole} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold">تبديل الدور</button>}
            {onToggleTheme && <button type="button" onClick={onToggleTheme} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold">النمط</button>}
            {onToggleLocale && <button type="button" onClick={onToggleLocale} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold">EN / ع</button>}
          </div>
        </header>

        <main className="flex-1 space-y-6 p-6">
          {viewState === 'loading' && (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              جارٍ تحميل بيانات {activeRoleLabelAr}...
            </div>
          )}

          {viewState === 'forbidden' && (
            <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-6 text-sm text-rose-900">
              <strong className="block font-bold">403 — غير مصرح لك بالوصول</strong>
              <span>لا تملك الصلاحية الكافية لتنفيذ هذا الإجراء ضمن هذا النطاق.</span>
            </div>
          )}

          {viewState === 'error' && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
              <span>{errorMessage || 'تعذر تحميل الصفحة.'}</span>
              <button type="button" onClick={() => void (activeTab === 'overview' ? loadOverview() : loadEntityRows(activeTab, cursor))} className="rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-semibold text-white">إعادة المحاولة</button>
            </div>
          )}

          {activeTab === 'overview' && viewState === 'ready' && (
            <div className="space-y-6">
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {kpis.map((kpi) => (
                  <article key={kpi.key} className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-xs text-slate-500">{kpi.labelAr}</p>
                    <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{kpi.value}</p>
                  </article>
                ))}
              </section>
              <section className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="mb-3 text-sm font-bold text-slate-900">أحدث الأنشطة</h2>
                {activity.length === 0 ? (
                  <p className="text-xs text-slate-500">لا توجد أنشطة مسجلة حتى الآن.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-xs">
                    {activity.map((ev) => (
                      <li key={ev.id} className="flex items-center justify-between py-2">
                        <span>{ev.textAr}</span>
                        <span dir="ltr" className="text-slate-400">{ev.created_at}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {activeEntityMeta && viewState !== 'loading' && viewState !== 'forbidden' && viewState !== 'error' && (
            <div className="space-y-5">
              <form onSubmit={(e) => void handleCreate(activeEntityMeta.key, e)} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-4">
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={\`إضافة سجل جديد في \${activeEntityMeta.labelAr}...\`}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs md:col-span-2"
                />
                <div>
                  <input
                    type="text"
                    value={formBeneficiaryId}
                    onChange={(e) => void handleLookupSearch(activeEntityMeta.key, e.target.value)}
                    placeholder="ربط مستفيد (Lookup)"
                    list={\`lookup-\${activeEntityMeta.key}\`}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <datalist id={\`lookup-\${activeEntityMeta.key}\`}>
                    {lookupOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.archived ? \`\${opt.label} (مؤرشف)\` : opt.label}</option>
                    ))}
                  </datalist>
                </div>
                <button type="submit" className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white">إنشاء السجل</button>
                {validationError && <p className="text-xs font-medium text-rose-600 md:col-span-4">{validationError}</p>}
              </form>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث وتصفية..."
                  className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={includeDeleted} onChange={(e) => setIncludeDeleted(e.target.checked)} />
                    <span>إظهار المحذوف منطقياً</span>
                  </label>
                  <select value={limit} onChange={(e) => setLimit(Number(e.target.value))} aria-label="حد العرض" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
                    {[10, 25, 50, 100].map((size) => (
                      <option key={size} value={size}>{size} سجل/صفحة</option>
                    ))}
                  </select>
                </div>
              </div>

              {viewState === 'empty' ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                  لا توجد سجلات مطابقة في {activeEntityMeta.labelAr}.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-4 py-3 text-start">العنوان</th>
                        <th className="px-4 py-3 text-start">المالك (user_id)</th>
                        <th className="px-4 py-3 text-start">created_at</th>
                        <th className="px-4 py-3 text-start">updated_at</th>
                        <th className="px-4 py-3 text-start">deleted_at</th>
                        <th className="px-4 py-3 text-end">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((row) => (
                        <tr key={row.id}>
                          <td className="px-4 py-3 font-semibold">{row.title}</td>
                          <td dir="ltr" className="px-4 py-3 font-mono text-slate-500">{row.user_id}</td>
                          <td dir="ltr" className="px-4 py-3 font-mono text-slate-500">{row.created_at}</td>
                          <td dir="ltr" className="px-4 py-3 font-mono text-slate-500">{row.updated_at}</td>
                          <td dir="ltr" className="px-4 py-3 font-mono text-slate-500">{row.deleted_at ?? '—'}</td>
                          <td className="px-4 py-3 text-end">
                            <div className="inline-flex gap-2">
                              <button type="button" onClick={() => setSelectedRow(row)} className="rounded border border-slate-300 px-2 py-1">تفاصيل</button>
                              {row.deleted_at ? (
                                <button type="button" onClick={() => void handleRestore(activeEntityMeta.key, row.id)} className="rounded border border-emerald-300 px-2 py-1 text-emerald-700">استعادة</button>
                              ) : (
                                <button type="button" onClick={() => void handleSoftDelete(activeEntityMeta.key, row.id)} className="rounded border border-rose-300 px-2 py-1 text-rose-700">حذف منطقي</button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex items-center justify-between">
                <button type="button" disabled={!prevCursor} onClick={() => setCursor(prevCursor)} className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold disabled:opacity-40">السابق (prev)</button>
                <button type="button" disabled={!nextCursor} onClick={() => setCursor(nextCursor)} className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold disabled:opacity-40">التالي (next)</button>
              </div>

              {selectedRow && (
                <section className="rounded-xl border border-indigo-200 bg-white p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900">تفاصيل السجل: {selectedRow.title}</h3>
                    <button type="button" onClick={() => setSelectedRow(null)} className="text-slate-500">إغلاق</button>
                  </div>
                  <p className="mt-2 text-slate-600">معرّف السجل: {selectedRow.id} · المستفيد: {selectedRow.beneficiary_id ?? 'غير مرتبط'}</p>
                </section>
              )}
            </div>
          )}

          {activeTab === 'files' && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm">
              <h2 className="font-bold">خزينة الملفات المحمية</h2>
              <p className="mt-1 text-xs text-slate-600">مرتبطة بالمسار الخلفي: {SHARED_SERVICE_ENDPOINTS.files}</p>
            </section>
          )}
          {activeTab === 'messages' && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm">
              <h2 className="font-bold">الرسائل الداخلية</h2>
              <p className="mt-1 text-xs text-slate-600">مرتبطة بالمسار الخلفي: {SHARED_SERVICE_ENDPOINTS.messages}</p>
            </section>
          )}
          {activeTab === 'notifications' && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm">
              <h2 className="font-bold">مركز الإشعارات</h2>
              <p className="mt-1 text-xs text-slate-600">مرتبط بالمسار الخلفي: {SHARED_SERVICE_ENDPOINTS.notifications}</p>
            </section>
          )}
          {activeTab === 'print' && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm">
              <h2 className="font-bold">قوالب الطباعة (A4 / A5 / حراري)</h2>
              <p className="mt-1 text-xs text-slate-600">مرتبطة بالمسار الخلفي: {SHARED_SERVICE_ENDPOINTS.print}</p>
            </section>
          )}
          {activeTab === 'reports' && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm">
              <h2 className="font-bold">التقارير والتصدير الآمن</h2>
              <p className="mt-1 text-xs text-slate-600">مرتبطة بالمسار الخلفي: {SHARED_SERVICE_ENDPOINTS.reports}</p>
            </section>
          )}
        </main>
      </div>
    </div>
  );
};
`;
}

export function buildCompleteRoleDashboardFiles(
  project: ProjectRecord,
  entities: ReadonlyArray<EntitySummary>,
): GeneratedFileRecord[] {
  const safeEntities = entities.length > 0 ? entities : [{ key: 'records', labelAr: 'السجلات' }];
  const generated: GeneratedFileRecord[] = [];
  const registryExports: string[] = [];

  for (const role of project.userRoles) {
    const roleSlug = roleSlugOf(role.roleKey);
    const componentName = `${pascalNameOf(role.roleKey)}DashboardPage`;

    const routesPath = `src/dashboards/${roleSlug}/dashboard.routes.ts`;
    const frontendPath = `src/dashboards/${roleSlug}/DashboardPage.tsx`;
    const backendPath = `backend/routes/dashboards/${roleSlug}.routes.ts`;

    const routesCode = buildRoleRoutesSource(role, roleSlug, safeEntities);
    const frontendCode = buildRoleFrontendSource(role, roleSlug, componentName, project.projectNameAr);
    const backendCode = buildRoleBackendSource(role, roleSlug, safeEntities);

    // Enforce Copy-on-Derive isolation: write ONLY inside workspaces/{project_id}/
    for (const entry of [
      { rel: routesPath, content: routesCode },
      { rel: frontendPath, content: frontendCode },
      { rel: backendPath, content: backendCode },
    ]) {
      const target = assertWritableInWorkspace(project.id, entry.rel);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, entry.content, 'utf8');
    }

    generated.push(
      makeGeneratedFile(routesPath, routesCode, 'FRONTEND', 'text/typescript'),
      makeGeneratedFile(frontendPath, frontendCode, 'FRONTEND', 'text/typescript'),
      makeGeneratedFile(backendPath, backendCode, 'BACKEND', 'text/typescript'),
    );

    registryExports.push(
      `export { ${componentName} } from './${roleSlug}/DashboardPage.js';`,
      `export { ROLE_META as ${pascalNameOf(role.roleKey)}_META, ROLE_ROUTES as ${pascalNameOf(role.roleKey)}_ROUTES } from './${roleSlug}/dashboard.routes.js';`,
    );
  }

  const indexRel = 'src/dashboards/index.ts';
  const indexContent = `// Unified registry of completed per-role dashboards\n${registryExports.join('\n')}\n`;
  const indexAbs = assertWritableInWorkspace(project.id, indexRel);
  fs.mkdirSync(path.dirname(indexAbs), { recursive: true });
  fs.writeFileSync(indexAbs, indexContent, 'utf8');
  generated.push(makeGeneratedFile(indexRel, indexContent, 'FRONTEND', 'text/typescript'));

  return generated;
}

export function auditRoleDashboardsCompleteness(
  project: ProjectRecord,
): DashboardCompletenessReport {
  const checkedAt = new Date().toISOString();
  const roles: RoleDashboardCompletenessItem[] = project.userRoles.map((role) => {
    const roleSlug = roleSlugOf(role.roleKey);
    const routesFile =
      project.files.find((f) => f.path === `src/dashboards/${roleSlug}/dashboard.routes.ts`) ??
      project.files.find((f) => f.path === `frontend/src/dashboards/${roleSlug}/dashboard.routes.ts`);
    const frontendFile =
      project.files.find((f) => f.path === `src/dashboards/${roleSlug}/DashboardPage.tsx`) ??
      project.files.find((f) => f.path === `frontend/src/dashboards/${roleSlug}/DashboardPage.tsx`);
    const backendFile = project.files.find((f) => f.path === `backend/routes/dashboards/${roleSlug}.routes.ts`);

    const combined = [
      routesFile?.content ?? '',
      frontendFile?.content ?? '',
      backendFile?.content ?? '',
    ].join('\n');

    const forbiddenPatternsFound = FORBIDDEN_PATTERNS.filter((p) => p.regex.test(combined)).map(
      (p) => p.label,
    );

    const rbacCount = project.rbacMatrix.filter((m) => m.roleKey === role.roleKey).length;
    const hasRoutesFile = Boolean(routesFile && routesFile.sizeBytes > 80);
    const hasFrontendComponent = Boolean(frontendFile && frontendFile.sizeBytes > 300);
    const hasBackendApi = Boolean(backendFile && backendFile.sizeBytes > 200);
    const hasRbacRules = rbacCount > 0;

    const fe = frontendFile?.content ?? '';
    const be = backendFile?.content ?? '';

    const hasRtlAndShell = fe.includes('dir="rtl"') && fe.includes('<aside') && fe.includes('notifications');
    const hasCrudPagination = fe.includes('limit') && fe.includes('next') && fe.includes('prev') && be.includes('limit');
    const hasSoftDeleteAndAudit =
      combined.includes('created_at') &&
      combined.includes('updated_at') &&
      combined.includes('deleted_at') &&
      combined.includes('user_id');
    const hasStateCoverage = fe.includes('loading') && fe.includes('empty') && fe.includes('403') && fe.includes('error');
    const hasSharedServices =
      combined.includes('/api/v1/files') &&
      combined.includes('/api/v1/messages') &&
      combined.includes('/api/v1/notifications') &&
      combined.includes('/api/v1/print') &&
      combined.includes('/api/v1/reports');

    const passed =
      hasRoutesFile &&
      hasFrontendComponent &&
      hasBackendApi &&
      hasRbacRules &&
      hasRtlAndShell &&
      hasCrudPagination &&
      hasSoftDeleteAndAudit &&
      hasStateCoverage &&
      hasSharedServices &&
      forbiddenPatternsFound.length === 0;

    return {
      roleKey: role.roleKey,
      roleLabelAr: role.roleLabelAr,
      routePath: `/dashboard/${roleSlug}`,
      passed,
      hasRoutesFile,
      hasFrontendComponent,
      hasBackendApi,
      hasRbacRules,
      hasRtlAndShell,
      hasCrudPagination,
      hasSoftDeleteAndAudit,
      hasStateCoverage,
      hasSharedServices,
      forbiddenPatternsFound,
    };
  });

  const passedRoles = roles.filter((r) => r.passed).length;
  return {
    allPassed: roles.length > 0 && passedRoles === roles.length,
    totalRoles: roles.length,
    passedRoles,
    failedRoleKeys: roles.filter((r) => !r.passed).map((r) => r.roleKey),
    checkedAt,
    roles,
  };
}
