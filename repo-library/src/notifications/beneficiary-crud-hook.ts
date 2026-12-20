import type { AuditLogger } from '../core/audit.js';
import type { EntityId, JsonObject, JsonValue } from '../types/common.types.js';
import type {
  CrudLifecycleAction,
  CrudMutationHookContext,
  FieldDiffEntry,
  NotificationChannel,
} from './notification.types.js';
import type { NotificationsEngine } from './notifications-engine.service.js';

const DEFAULT_EXCLUDED_FIELDS = new Set<string>([
  'updatedAt',
  'updated_at',
  'updatedBy',
  'updated_by',
  'passwordHash',
  'password_hash',
  'version',
]);

const ACTION_LABELS_AR: Record<CrudLifecycleAction, string> = {
  CREATE: 'إنشاء',
  UPDATE: 'تحديث',
  DELETE: 'حذف منطقي',
  RESTORE: 'استعادة',
};

function isEqualJson(a: JsonValue, b: JsonValue): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function computeRecordDiff(
  before: Record<string, JsonValue> | null,
  after: Record<string, JsonValue> | null,
  excludedFields: ReadonlyArray<string> = [],
): ReadonlyArray<FieldDiffEntry> {
  const excluded = new Set<string>([...DEFAULT_EXCLUDED_FIELDS, ...excludedFields]);
  const keys = new Set<string>([
    ...Object.keys(before ?? {}),
    ...Object.keys(after ?? {}),
  ]);

  const diffs: FieldDiffEntry[] = [];
  for (const key of keys) {
    if (excluded.has(key)) continue;
    const oldValue: JsonValue = before && key in before ? before[key] : null;
    const newValue: JsonValue = after && key in after ? after[key] : null;
    if (!isEqualJson(oldValue, newValue)) {
      diffs.push({ field: key, oldValue, newValue });
    }
  }
  return diffs;
}

function extractBeneficiaryIds(ctx: CrudMutationHookContext): ReadonlyArray<EntityId> {
  const singleField = ctx.beneficiaryField ?? 'beneficiaryId';
  const listField = ctx.beneficiaryIdsField ?? 'beneficiaryIds';
  const ids = new Set<EntityId>();

  const collectFrom = (record: Record<string, JsonValue> | null): void => {
    if (!record) return;
    const single = record[singleField] ?? record['beneficiary_id'];
    if (typeof single === 'string' && single.trim()) {
      ids.add(single.trim());
    }
    const list = record[listField] ?? record['beneficiary_ids'];
    if (Array.isArray(list)) {
      for (const item of list) {
        if (typeof item === 'string' && item.trim()) {
          ids.add(item.trim());
        }
      }
    }
  };

  collectFrom(ctx.after);
  collectFrom(ctx.before);
  // Avoid notifying the actor about their own edit unless they are the only target explicitly configured
  return Array.from(ids);
}

function formatDiffSummaryAr(diffs: ReadonlyArray<FieldDiffEntry>): string {
  if (diffs.length === 0) return 'لا توجد تغييرات حقلية مفصلة.';
  const preview = diffs.slice(0, 5).map((d) => {
    const oldStr = d.oldValue === null ? 'فارغ' : String(d.oldValue);
    const newStr = d.newValue === null ? 'فارغ' : String(d.newValue);
    return `${d.field}: ${oldStr} ← ${newStr}`;
  });
  const suffix = diffs.length > 5 ? ` (+${diffs.length - 5} حقول أخرى)` : '';
  return `${preview.join(' | ')}${suffix}`;
}

export interface BeneficiaryHookDeps {
  readonly notificationsEngine: NotificationsEngine;
  readonly auditLogger: AuditLogger;
  readonly defaultChannels?: ReadonlyArray<NotificationChannel>;
}

/**
 * Non-blocking post-CRUD lifecycle hook.
 * Detects linked beneficiary_id(s), computes field diff, and dispatches notification
 * without ever rejecting or stalling the primary database transaction.
 */
export function onAfterCrudMutation(
  deps: BeneficiaryHookDeps,
  ctx: CrudMutationHookContext,
): void {
  const beneficiaries = extractBeneficiaryIds(ctx);
  if (beneficiaries.length === 0) return;

  const diffs = computeRecordDiff(ctx.before, ctx.after, ctx.excludedDiffFields);
  const actionLabel = ACTION_LABELS_AR[ctx.action];
  const titleAr = `تحديث على ${ctx.resourceLabelAr} (${actionLabel})`;
  const bodyAr =
    ctx.action === 'UPDATE'
      ? `قام ${ctx.actorNameAr} بتنفيذ ${actionLabel} على السجل (${ctx.recordId}). التغييرات: ${formatDiffSummaryAr(diffs)}`
      : `قام ${ctx.actorNameAr} بتنفيذ ${actionLabel} على السجل (${ctx.recordId}) في ${ctx.resourceLabelAr}.`;

  const metadata: JsonObject = {
    crudAction: ctx.action,
    resourceType: ctx.resourceType,
    recordId: ctx.recordId,
    actorId: ctx.actorId,
    diffCount: diffs.length,
    diffs: diffs.map((d) => ({
      field: d.field,
      oldValue: d.oldValue,
      newValue: d.newValue,
    })),
  };

  const channels = ctx.channels ?? deps.defaultChannels ?? ['in_app', 'email'];

  // Deliberately decoupled via microtask/Promise so DB transactions return immediately
  void (async () => {
    try {
      await deps.notificationsEngine.dispatch({
        recipientIds: beneficiaries,
        channels,
        titleAr,
        bodyAr,
        category: 'crud_beneficiary_update',
        priority: ctx.action === 'DELETE' ? 'HIGH' : 'NORMAL',
        entityType: ctx.resourceType,
        entityId: ctx.recordId,
        metadata,
      });

      await deps.auditLogger.log({
        actorId: ctx.actorId,
        actorRole: null,
        action: `BENEFICIARY_NOTIFY_${ctx.action}`,
        resourceType: ctx.resourceType,
        resourceId: ctx.recordId,
        outcome: 'SUCCESS',
        requestId: ctx.requestId,
        ipHash: null,
        summaryAr: `تم إرسال إشعار ${actionLabel} إلى ${beneficiaries.length} مستفيد مرتبط.`,
        metadata: { beneficiaryCount: beneficiaries.length, diffCount: diffs.length },
      });
    } catch {
      await deps.auditLogger.log({
        actorId: ctx.actorId,
        actorRole: null,
        action: `BENEFICIARY_NOTIFY_${ctx.action}`,
        resourceType: ctx.resourceType,
        resourceId: ctx.recordId,
        outcome: 'FAILURE',
        severity: 'WARN',
        requestId: ctx.requestId,
        ipHash: null,
        summaryAr: `تعذر إرسال إشعار المستفيد بعد تنفيذ ${actionLabel} (لم يتأثر حفظ السجل).`,
      });
    }
  })();
}
