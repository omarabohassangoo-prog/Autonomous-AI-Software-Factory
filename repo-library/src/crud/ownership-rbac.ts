import { ForbiddenError } from '../core/errors.js';
import { nowIso } from '../core/helper.js';
import type { EntityId } from '../types/common.types.js';
import type {
  AuthContext,
  DataScope,
  PermissionKey,
  RbacAction,
} from '../types/user-rbac.types.js';
import type { OwnedCrudRecord } from './crud.types.js';

export type CrudMutationAction = RbacAction | 'RESTORE' | 'PURGE';

export interface PolicyEvaluationResult {
  readonly allowed: boolean;
  readonly reasonCode: string;
  readonly reasonAr: string;
  readonly matchedScope: DataScope;
}

function findScope(actor: AuthContext, resourceKey: string, action: RbacAction): DataScope {
  if (actor.primaryRoleKey === 'super_admin' || actor.primaryRoleKey === 'admin') {
    return 'ALL';
  }
  const key = `${resourceKey}:${action.toLowerCase()}` as PermissionKey;
  const entry = actor.permissions.find((p) => p.permission === key);
  return entry?.scope ?? 'NONE';
}

function scopeMatchesRecord(actor: AuthContext, record: OwnedCrudRecord, scope: DataScope): boolean {
  if (scope === 'ALL') return true;
  if (scope === 'NONE') return false;
  if (scope === 'OWN') return record.ownerId === actor.userId || record.createdBy === actor.userId;
  if (scope === 'TEAM') {
    return Boolean(actor.teamId && record.ownerTeamId && actor.teamId === record.ownerTeamId);
  }
  if (scope === 'ASSIGNED') {
    return Boolean(record.assignedUserIds?.includes(actor.userId));
  }
  if (scope === 'LINKED') {
    return record.beneficiaryId === actor.userId || record.ownerId === actor.userId;
  }
  return false;
}

export function canMutateRecord(
  actor: AuthContext,
  resourceKey: string,
  action: CrudMutationAction,
  record?: OwnedCrudRecord,
): PolicyEvaluationResult {
  if (action === 'CREATE') {
    const scope = findScope(actor, resourceKey, 'CREATE');
    return scope === 'NONE'
      ? {
          allowed: false,
          reasonCode: 'MISSING_CREATE_PERMISSION',
          reasonAr: 'لا تملك صلاحية إنشاء هذا النوع من السجلات.',
          matchedScope: 'NONE',
        }
      : { allowed: true, reasonCode: 'GRANTED', reasonAr: 'مسموح بإنشاء السجل.', matchedScope: scope };
  }

  if (!record) {
    return {
      allowed: false,
      reasonCode: 'RECORD_REQUIRED',
      reasonAr: 'السجل المستهدف غير محدد.',
      matchedScope: 'NONE',
    };
  }

  // Soft-deleted records cannot be updated or soft-deleted again
  if (record.deletedAt && (action === 'UPDATE' || action === 'DELETE')) {
    return {
      allowed: false,
      reasonCode: 'RECORD_ALREADY_DELETED',
      reasonAr: 'هذا السجل محذوف منطقيًا. استعده أولًا قبل تعديله.',
      matchedScope: 'NONE',
    };
  }

  if (action === 'RESTORE') {
    if (!record.deletedAt) {
      return {
        allowed: false,
        reasonCode: 'RECORD_NOT_DELETED',
        reasonAr: 'السجل غير محذوف ولا يحتاج للاستعادة.',
        matchedScope: 'NONE',
      };
    }
    const scope = findScope(actor, resourceKey, 'DELETE');
    const ok = scopeMatchesRecord(actor, record, scope);
    return ok
      ? { allowed: true, reasonCode: 'GRANTED', reasonAr: 'مسموح باستعادة السجل.', matchedScope: scope }
      : {
          allowed: false,
          reasonCode: 'RESTORE_DENIED',
          reasonAr: 'ليس لديك صلاحية استعادة هذا السجل.',
          matchedScope: scope,
        };
  }

  // Hard delete (PURGE) requires explicit admin role AND record must already be soft-deleted
  if (action === 'PURGE') {
    if (!record.deletedAt) {
      return {
        allowed: false,
        reasonCode: 'SOFT_DELETE_FIRST',
        reasonAr: 'يُمنع الحذف النهائي قبل تنفيذ الحذف المنطقي (Soft Delete) أولًا.',
        matchedScope: 'NONE',
      };
    }
    const isAdmin = actor.primaryRoleKey === 'super_admin' || actor.primaryRoleKey === 'admin';
    return isAdmin
      ? { allowed: true, reasonCode: 'ADMIN_PURGE', reasonAr: 'مسموح بالحذف النهائي.', matchedScope: 'ALL' }
      : {
          allowed: false,
          reasonCode: 'PURGE_ADMIN_ONLY',
          reasonAr: 'الحذف النهائي متاح لمسؤولي النظام فقط.',
          matchedScope: 'NONE',
        };
  }

  const scope = findScope(actor, resourceKey, action);
  const ok = scopeMatchesRecord(actor, record, scope);
  return ok
    ? { allowed: true, reasonCode: 'GRANTED', reasonAr: 'مسموح بتنفيذ الإجراء.', matchedScope: scope }
    : {
        allowed: false,
        reasonCode: 'OWNERSHIP_OR_SCOPE_DENIED',
        reasonAr: 'لا تملك صلاحية تنفيذ هذا الإجراء على هذا السجل.',
        matchedScope: scope,
      };
}

export function assertCanMutateRecord(
  actor: AuthContext,
  resourceKey: string,
  action: CrudMutationAction,
  record?: OwnedCrudRecord,
): void {
  const decision = canMutateRecord(actor, resourceKey, action, record);
  if (!decision.allowed) {
    throw new ForbiddenError(decision.reasonCode, decision.reasonAr);
  }
}

export function applyCreateStamp<T extends Record<string, unknown>>(
  actor: AuthContext,
  payload: T,
  id: EntityId,
): T & OwnedCrudRecord {
  const now = nowIso();
  return {
    ...payload,
    id,
    ownerId: actor.userId,
    ownerTeamId: actor.teamId,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    createdBy: actor.userId,
    updatedBy: actor.userId,
    version: 1,
  };
}

export function applyUpdateStamp<TRecord extends OwnedCrudRecord>(
  actor: AuthContext,
  existing: TRecord,
  patch: Partial<TRecord>,
): TRecord {
  return {
    ...existing,
    ...patch,
    id: existing.id,
    ownerId: existing.ownerId,
    createdAt: existing.createdAt,
    createdBy: existing.createdBy,
    updatedAt: nowIso(),
    updatedBy: actor.userId,
    deletedAt: existing.deletedAt,
    version: existing.version + 1,
  };
}

export function applySoftDeleteStamp<TRecord extends OwnedCrudRecord>(
  actor: AuthContext,
  existing: TRecord,
): TRecord {
  const now = nowIso();
  return {
    ...existing,
    updatedAt: now,
    deletedAt: now,
    updatedBy: actor.userId,
    version: existing.version + 1,
  };
}

export function applyRestoreStamp<TRecord extends OwnedCrudRecord>(
  actor: AuthContext,
  existing: TRecord,
): TRecord {
  return {
    ...existing,
    updatedAt: nowIso(),
    deletedAt: null,
    updatedBy: actor.userId,
    version: existing.version + 1,
  };
}
