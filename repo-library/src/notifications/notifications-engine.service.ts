import { generateId, nowIso } from '../core/helper.js';
import type { EntityId, Nullable } from '../types/common.types.js';
import type {
  DeliveryReceipt,
  DispatchNotificationInput,
  InternalNotificationRecord,
  NotificationChannel,
  NotificationChannelAdapter,
  QuietHoursConfig,
  RetryQueueJob,
  UserChannelPreferences,
} from './notification.types.js';

export type InAppTransportListener = (notification: InternalNotificationRecord) => void;

const DEFAULT_ENABLED_CHANNELS: Readonly<Record<NotificationChannel, boolean>> = {
  in_app: true,
  email: true,
  sms: false,
  whatsapp: false,
  push: true,
  webhook: false,
};

function parseHhMmToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number.parseInt(hStr ?? '0', 10);
  const m = Number.parseInt(mStr ?? '0', 10);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return ((h % 24) * 60) + (m % 60);
}

export function isWithinQuietHours(config: QuietHoursConfig, now: Date = new Date()): boolean {
  if (!config.enabled) return false;
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const localMinutes = ((utcMinutes + config.timezoneOffsetMinutes) % 1440 + 1440) % 1440;
  const start = parseHhMmToMinutes(config.startTime);
  const end = parseHhMmToMinutes(config.endTime);

  if (start === end) return false;
  if (start < end) {
    return localMinutes >= start && localMinutes < end;
  }
  // Cross-midnight window (e.g. 22:00 -> 07:00)
  return localMinutes >= start || localMinutes < end;
}

export class NotificationsEngine {
  private readonly adapters = new Map<NotificationChannel, NotificationChannelAdapter>();
  private readonly preferences = new Map<EntityId, UserChannelPreferences>();
  private readonly inbox: InternalNotificationRecord[] = [];
  private readonly receipts: DeliveryReceipt[] = [];
  private readonly retryQueue: RetryQueueJob[] = [];
  private readonly listeners = new Map<EntityId, Set<InAppTransportListener>>();
  private readonly maxAttempts: number;
  private readonly baseBackoffMs: number;

  constructor(options?: { readonly maxAttempts?: number; readonly baseBackoffMs?: number }) {
    this.maxAttempts = options?.maxAttempts ?? 3;
    this.baseBackoffMs = options?.baseBackoffMs ?? 15_000;

    // Default built-in in_app adapter
    this.registerAdapter({
      channel: 'in_app',
      send: async () => ({ ok: true, providerMessageId: generateId('inapp') }),
    });
  }

  public registerAdapter(adapter: NotificationChannelAdapter): void {
    this.adapters.set(adapter.channel, adapter);
  }

  public setUserPreferences(prefs: UserChannelPreferences): void {
    this.preferences.set(prefs.userId, prefs);
  }

  public getUserPreferences(userId: EntityId): UserChannelPreferences {
    const existing = this.preferences.get(userId);
    if (existing) return existing;
    return {
      userId,
      enabledChannels: DEFAULT_ENABLED_CHANNELS,
      quietHours: { enabled: false, startTime: '22:00', endTime: '07:00', timezoneOffsetMinutes: 180 },
      updatedAt: nowIso(),
    };
  }

  public subscribeInApp(userId: EntityId, listener: InAppTransportListener): () => void {
    let set = this.listeners.get(userId);
    if (!set) {
      set = new Set();
      this.listeners.set(userId, set);
    }
    set.add(listener);
    return () => {
      set?.delete(listener);
      if (set && set.size === 0) this.listeners.delete(userId);
    };
  }

  private emitInApp(record: InternalNotificationRecord): void {
    const set = this.listeners.get(record.recipientId);
    if (!set) return;
    for (const listener of set) {
      listener(record);
    }
  }

  public async dispatch(input: DispatchNotificationInput): Promise<ReadonlyArray<DeliveryReceipt>> {
    const batchReceipts: DeliveryReceipt[] = [];
    const priority = input.priority ?? 'NORMAL';
    const createdAt = nowIso();

    for (const recipientId of input.recipientIds) {
      const prefs = this.getUserPreferences(recipientId);
      const quietActive = priority !== 'URGENT' && isWithinQuietHours(prefs.quietHours);
      const notificationId = generateId('ntf');

      // Store in-app notification record if in_app channel is requested & enabled
      if (input.channels.includes('in_app') && prefs.enabledChannels.in_app) {
        const record: InternalNotificationRecord = {
          id: notificationId,
          recipientId,
          titleAr: input.titleAr,
          bodyAr: input.bodyAr,
          category: input.category,
          priority,
          entityType: input.entityType ?? null,
          entityId: input.entityId ?? null,
          actionUrl: input.actionUrl ?? null,
          readAt: null,
          archivedAt: null,
          metadata: input.metadata ?? {},
          createdAt,
        };
        this.inbox.unshift(record);
        if (this.inbox.length > 5_000) this.inbox.length = 5_000;
        this.emitInApp(record);
      }

      for (const channel of input.channels) {
        if (!prefs.enabledChannels[channel]) {
          const receipt = this.pushReceipt({
            notificationId,
            recipientId,
            channel,
            status: 'SKIPPED_PREFERENCE',
            providerMessageId: null,
            attemptCount: 0,
            errorMessage: 'Channel disabled by user preferences.',
          });
          batchReceipts.push(receipt);
          continue;
        }

        if (quietActive && channel !== 'in_app') {
          const receipt = this.pushReceipt({
            notificationId,
            recipientId,
            channel,
            status: 'SKIPPED_QUIET_HOURS',
            providerMessageId: null,
            attemptCount: 0,
            errorMessage: 'Deferred due to user quiet hours.',
          });
          batchReceipts.push(receipt);
          continue;
        }

        const adapter = this.adapters.get(channel);
        const address: Nullable<string> = input.recipientAddresses?.[recipientId]?.[channel] ?? null;

        if (!adapter) {
          const receipt = this.pushReceipt({
            notificationId,
            recipientId,
            channel,
            status: 'FAILED',
            providerMessageId: null,
            attemptCount: 1,
            errorMessage: `No adapter registered for channel: ${channel}`,
          });
          batchReceipts.push(receipt);
          continue;
        }

        const result = await adapter.send({
          notificationId,
          recipientId,
          address,
          titleAr: input.titleAr,
          bodyAr: input.bodyAr,
          metadata: input.metadata ?? {},
        });

        if (result.ok) {
          batchReceipts.push(
            this.pushReceipt({
              notificationId,
              recipientId,
              channel,
              status: channel === 'in_app' ? 'DELIVERED' : 'SENT',
              providerMessageId: result.providerMessageId ?? null,
              attemptCount: 1,
              errorMessage: null,
            }),
          );
        } else {
          this.enqueueRetry({
            jobId: generateId('rjq'),
            notificationId,
            recipientId,
            channel,
            address,
            titleAr: input.titleAr,
            bodyAr: input.bodyAr,
            category: input.category,
            priority,
            attempt: 1,
            maxAttempts: this.maxAttempts,
            nextAttemptAtMs: Date.now() + this.baseBackoffMs,
            lastError: result.error ?? 'Unknown adapter failure',
          });
          batchReceipts.push(
            this.pushReceipt({
              notificationId,
              recipientId,
              channel,
              status: 'QUEUED',
              providerMessageId: null,
              attemptCount: 1,
              errorMessage: result.error ?? 'Scheduled for retry',
            }),
          );
        }
      }
    }

    return batchReceipts;
  }

  public async processRetryQueue(nowMs = Date.now()): Promise<number> {
    let processed = 0;
    const remaining: RetryQueueJob[] = [];

    for (const job of this.retryQueue) {
      if (job.nextAttemptAtMs > nowMs) {
        remaining.push(job);
        continue;
      }
      processed += 1;
      const adapter = this.adapters.get(job.channel);
      if (!adapter) continue;

      const result = await adapter.send({
        notificationId: job.notificationId,
        recipientId: job.recipientId,
        address: job.address,
        titleAr: job.titleAr,
        bodyAr: job.bodyAr,
        metadata: { retryAttempt: job.attempt + 1 },
      });

      if (result.ok) {
        this.pushReceipt({
          notificationId: job.notificationId,
          recipientId: job.recipientId,
          channel: job.channel,
          status: 'SENT',
          providerMessageId: result.providerMessageId ?? null,
          attemptCount: job.attempt + 1,
          errorMessage: null,
        });
      } else if (job.attempt + 1 < job.maxAttempts) {
        const nextDelay = this.baseBackoffMs * Math.pow(2, job.attempt);
        remaining.push({
          ...job,
          attempt: job.attempt + 1,
          nextAttemptAtMs: nowMs + nextDelay,
          lastError: result.error ?? 'Retry failed',
        });
      } else {
        this.pushReceipt({
          notificationId: job.notificationId,
          recipientId: job.recipientId,
          channel: job.channel,
          status: 'FAILED',
          providerMessageId: null,
          attemptCount: job.attempt + 1,
          errorMessage: result.error ?? 'Max retry attempts exhausted',
        });
      }
    }

    this.retryQueue.length = 0;
    this.retryQueue.push(...remaining);
    return processed;
  }

  public listInbox(
    userId: EntityId,
    options?: { readonly includeArchived?: boolean; readonly limit?: number },
  ): ReadonlyArray<InternalNotificationRecord> {
    const includeArchived = options?.includeArchived ?? false;
    const limit = Math.min(Math.max(1, options?.limit ?? 50), 200);
    return this.inbox
      .filter((n) => n.recipientId === userId && (includeArchived || !n.archivedAt))
      .slice(0, limit);
  }

  public getUnreadCount(userId: EntityId): number {
    return this.inbox.filter((n) => n.recipientId === userId && !n.readAt && !n.archivedAt).length;
  }

  public markAsRead(userId: EntityId, notificationId: EntityId): boolean {
    const idx = this.inbox.findIndex((n) => n.id === notificationId && n.recipientId === userId);
    if (idx === -1) return false;
    this.inbox[idx] = { ...this.inbox[idx], readAt: this.inbox[idx].readAt ?? nowIso() };
    return true;
  }

  public markAllAsRead(userId: EntityId): number {
    const ts = nowIso();
    let count = 0;
    for (let i = 0; i < this.inbox.length; i += 1) {
      const n = this.inbox[i];
      if (n.recipientId === userId && !n.readAt && !n.archivedAt) {
        this.inbox[i] = { ...n, readAt: ts };
        count += 1;
      }
    }
    return count;
  }

  public archiveNotification(userId: EntityId, notificationId: EntityId): boolean {
    const idx = this.inbox.findIndex((n) => n.id === notificationId && n.recipientId === userId);
    if (idx === -1) return false;
    const ts = nowIso();
    this.inbox[idx] = { ...this.inbox[idx], archivedAt: ts, readAt: this.inbox[idx].readAt ?? ts };
    return true;
  }

  public getReceipts(limit = 100): ReadonlyArray<DeliveryReceipt> {
    return this.receipts.slice(0, Math.max(1, limit));
  }

  public getPendingRetryJobs(): ReadonlyArray<RetryQueueJob> {
    return [...this.retryQueue];
  }

  private pushReceipt(input: Omit<DeliveryReceipt, 'id' | 'processedAt'>): DeliveryReceipt {
    const receipt: DeliveryReceipt = {
      ...input,
      id: generateId('rcpt'),
      processedAt: nowIso(),
    };
    this.receipts.unshift(receipt);
    if (this.receipts.length > 5_000) this.receipts.length = 5_000;
    return receipt;
  }

  private enqueueRetry(job: RetryQueueJob): void {
    this.retryQueue.push(job);
  }
}
