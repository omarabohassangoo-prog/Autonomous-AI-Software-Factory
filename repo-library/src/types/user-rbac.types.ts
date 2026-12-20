import type {
  AuditedEntity,
  EntityId,
  IsoDateString,
  LocaleCode,
  Nullable,
  ThemeVariant,
} from './common.types.js';

export type DataScope = 'ALL' | 'TEAM' | 'ASSIGNED' | 'LINKED' | 'OWN' | 'NONE';
export type RbacAction = 'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'EXPORT';
export type RoleTemplateType = 'ADMIN' | 'CLIENT' | 'EXTENSIBLE';
export type UserStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | 'DEACTIVATED';
export type PermissionKey = `${string}:${Lowercase<RbacAction>}`;

export interface UserRole {
  readonly id: EntityId;
  readonly roleKey: string;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly templateType: RoleTemplateType;
  readonly hierarchyLevel: number;
  readonly defaultScope: Exclude<DataScope, 'NONE'>;
  readonly isSystem: boolean;
}

export interface RolePermissionRule {
  readonly roleKey: string;
  readonly resourceKey: string;
  readonly resourceLabelAr: string;
  readonly actions: Readonly<Record<RbacAction, { readonly allowed: boolean; readonly scope: DataScope }>>;
}

export interface RbacMatrixEntry {
  readonly roleKey: string;
  readonly permission: PermissionKey;
  readonly scope: DataScope;
  readonly conditionKey: Nullable<string>;
}

export interface UserPreferences {
  readonly locale: LocaleCode;
  readonly theme: ThemeVariant;
  readonly emailNotifications: boolean;
  readonly smsNotifications: boolean;
  readonly whatsappNotifications: boolean;
}

export interface UserAccount extends AuditedEntity {
  readonly email: string;
  readonly phone: Nullable<string>;
  readonly fullName: string;
  readonly passwordHash: string;
  readonly status: UserStatus;
  readonly primaryRoleKey: string;
  readonly roleKeys: ReadonlyArray<string>;
  readonly teamId: Nullable<EntityId>;
  readonly emailVerifiedAt: Nullable<IsoDateString>;
  readonly phoneVerifiedAt: Nullable<IsoDateString>;
  readonly totpEnabled: boolean;
  readonly failedLoginAttempts: number;
  readonly lockedUntil: Nullable<IsoDateString>;
  readonly lastLoginAt: Nullable<IsoDateString>;
  readonly preferences: UserPreferences;
}

export type SafeUserDTO = Omit<UserAccount, 'passwordHash' | 'failedLoginAttempts' | 'lockedUntil'>;

export interface AuthContext {
  readonly userId: EntityId;
  readonly sessionId: EntityId;
  readonly email: string;
  readonly fullName: string;
  readonly primaryRoleKey: string;
  readonly roleKeys: ReadonlyArray<string>;
  readonly teamId: Nullable<EntityId>;
  readonly permissions: ReadonlyArray<RbacMatrixEntry>;
  readonly totpVerified: boolean;
  readonly issuedAt: IsoDateString;
}
