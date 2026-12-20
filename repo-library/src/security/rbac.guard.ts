import type { MiddlewareFn } from '../types/api.types.js';
import type { EntityId, Nullable } from '../types/common.types.js';
import type { AuthContext, DataScope, PermissionKey } from '../types/user-rbac.types.js';
import { ForbiddenError, UnauthorizedError } from '../core/errors.js';

const SCOPE_RANK: Readonly<Record<DataScope, number>> = { NONE: 0, OWN: 1, LINKED: 2, ASSIGNED: 3, TEAM: 4, ALL: 5 };

export function resolvePermissionScope(auth: Nullable<AuthContext>, permission: PermissionKey): DataScope {
  if (!auth) return 'NONE';
  let best: DataScope = 'NONE';
  const [resource] = permission.split(':');
  for (const entry of auth.permissions) {
    const entryPerm = entry.permission as string;
    if (entry.permission === permission || entryPerm === '*:*' || entryPerm === `${resource}:*`) {
      if (SCOPE_RANK[entry.scope] > SCOPE_RANK[best]) best = entry.scope;
    }
  }
  return best;
}

export interface RecordOwnership {
  readonly ownerId?: Nullable<EntityId>;
  readonly teamId?: Nullable<EntityId>;
  readonly assignedUserIds?: ReadonlyArray<EntityId>;
  readonly linkedUserIds?: ReadonlyArray<EntityId>;
}

export function canAccessRecord(auth: Nullable<AuthContext>, permission: PermissionKey, ownership: RecordOwnership): boolean {
  if (!auth) return false;
  const scope = resolvePermissionScope(auth, permission);
  if (scope === 'NONE') return false;
  if (scope === 'ALL') return true;
  if (scope === 'TEAM') return Boolean(auth.teamId && ownership.teamId && auth.teamId === ownership.teamId);
  if (scope === 'ASSIGNED') return Boolean(ownership.assignedUserIds?.includes(auth.userId));
  if (scope === 'LINKED') return Boolean(ownership.linkedUserIds?.includes(auth.userId));
  return ownership.ownerId === auth.userId;
}

export function requireAuth(): MiddlewareFn {
  return async (req, _res, next) => {
    if (!req.auth) throw new UnauthorizedError('Authentication required.', 'يجب تسجيل الدخول للوصول إلى هذه الخدمة.');
    await next();
  };
}

export function requireRole(allowedRoles: ReadonlyArray<string>): MiddlewareFn {
  const roleSet = new Set(allowedRoles);
  return async (req, _res, next) => {
    if (!req.auth) throw new UnauthorizedError();
    if (!req.auth.roleKeys.some((r) => roleSet.has(r))) {
      throw new ForbiddenError('Role denied.', 'دور حسابك الحالي لا يملك صلاحية الوصول إلى هذه الصفحة.');
    }
    await next();
  };
}

export function requirePermission(permission: PermissionKey): MiddlewareFn {
  return async (req, _res, next) => {
    if (!req.auth) throw new UnauthorizedError();
    if (resolvePermissionScope(req.auth, permission) === 'NONE') {
      throw new ForbiddenError(`Missing permission ${permission}.`, 'ليس لديك الصلاحية المطلوبة لتنفيذ هذا الإجراء.');
    }
    await next();
  };
}
