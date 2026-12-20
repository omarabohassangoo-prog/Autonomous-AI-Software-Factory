import type {
  EntityId,
  IsoDateString,
  JsonObject,
  JsonValue,
  Nullable,
} from '../types/common.types.js';

export type NotificationChannel = 'in_app' | 'email' | 'sms' | 'whatsapp' | 'push' | 'webhook';
export type NotificationPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type DeliveryStatus = 'QUEUED' | 'SENT' | 'DELIVERED' | 'FAILED' | 'SKIPPED_QUIET_HOURS' | 'SKIPPED_PREFERENCE';
export type CrudLifecycleAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'RESTORE';

export interface QuietHoursConfig {
  readonly enabled: boolean;
  /** 24-hour local format, e.g. "22:00" */
  readonly startTime: string;
  /** 24-hour local format, e.g. "07:00" */
  readonly endTime: string;
  readonly timezoneOffsetMinutes: number;
}

export interface UserChannelPreferences {
  readonly userId: EntityId;
  readonly enabledChannels: Readonly<Record<NotificationChannel, boolean>>;
  readonly quietHours: QuietHoursConfig;
  readonly updatedAt: IsoDateString;
}

export interface InternalNotificationRecord {
  readonly id: EntityId;
  readonly recipientId: EntityId;
  readonly titleAr: string;
  readonly bodyAr: string;
  readonly category: string;
  readonly priority: NotificationPriority;
  readonly entityType: Nullable<string>;
  readonly entityId: Nullable<EntityId>;
  readonly actionUrl: Nullable<string>;
  readonly readAt: Nullable<IsoDateString>;
  readonly archivedAt: Nullable<IsoDateString>;
  readonly metadata: JsonObject;
  readonly createdAt: IsoDateString;
}

export interface DispatchNotificationInput {
  readonly recipientIds: ReadonlyArray<EntityId>;
  readonly channels: ReadonlyArray<NotificationChannel>;
  readonly titleAr: string;
  readonly bodyAr: string;
  readonly category: string;
  readonly priority?: NotificationPriority;
  readonly entityType?: string;
  readonly entityId?: EntityId;
  readonly actionUrl?: string;
  readonly metadata?: JsonObject;
  readonly recipientAddresses?: Readonly<Record<string, Partial<Record<NotificationChannel, string>>>>;
}

export interface DeliveryReceipt {
  readonly id: EntityId;
  readonly notificationId: EntityId;
  readonly recipientId: EntityId;
  readonly channel: NotificationChannel;
  readonly status: DeliveryStatus;
  readonly providerMessageId: Nullable<string>;
  readonly attemptCount: number;
  readonly errorMessage: Nullable<string>;
  readonly processedAt: IsoDateString;
}

export interface RetryQueueJob {
  readonly jobId: EntityId;
  readonly notificationId: EntityId;
  readonly recipientId: EntityId;
  readonly channel: NotificationChannel;
  readonly address: Nullable<string>;
  readonly titleAr: string;
  readonly bodyAr: string;
  readonly category: string;
  readonly priority: NotificationPriority;
  readonly attempt: number;
  readonly maxAttempts: number;
  readonly nextAttemptAtMs: number;
  readonly lastError: Nullable<string>;
}

export interface NotificationChannelAdapter {
  readonly channel: NotificationChannel;
  send(payload: {
    readonly notificationId: EntityId;
    readonly recipientId: EntityId;
    readonly address: Nullable<string>;
    readonly titleAr: string;
    readonly bodyAr: string;
    readonly metadata: JsonObject;
  }): Promise<{ readonly ok: boolean; readonly providerMessageId?: string; readonly error?: string }>;
}

export interface FieldDiffEntry {
  readonly field: string;
  readonly oldValue: JsonValue;
  readonly newValue: JsonValue;
}

export interface CrudMutationHookContext {
  readonly action: CrudLifecycleAction;
  readonly resourceType: string;
  readonly resourceLabelAr: string;
  readonly recordId: EntityId;
  readonly actorId: EntityId;
  readonly actorNameAr: string;
  readonly before: Nullable<Record<string, JsonValue>>;
  readonly after: Nullable<Record<string, JsonValue>>;
  readonly beneficiaryField?: string;
  readonly beneficiaryIdsField?: string;
  readonly excludedDiffFields?: ReadonlyArray<string>;
  readonly channels?: ReadonlyArray<NotificationChannel>;
  readonly requestId: string;
}
