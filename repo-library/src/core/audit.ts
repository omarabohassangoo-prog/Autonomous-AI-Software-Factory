import type { EntityId, IsoDateString, JsonObject, Nullable } from '../types/common.types.js';
import { generateId, nowIso, sha256Hex } from './helper.js';

export type AuditOutcome = 'SUCCESS' | 'FAILURE' | 'DENIED';
export type AuditSeverity = 'INFO' | 'WARN' | 'CRITICAL';

export interface AuditEventInput {
  readonly actorId: Nullable<EntityId>;
  readonly actorRole: Nullable<string>;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: Nullable<EntityId>;
  readonly outcome: AuditOutcome;
  readonly severity?: AuditSeverity;
  readonly requestId: string;
  readonly ipHash: Nullable<string>;
  readonly summaryAr: string;
  readonly metadata?: JsonObject;
}

export interface AuditRecord extends AuditEventInput {
  readonly id: EntityId;
  readonly severity: AuditSeverity;
  readonly metadata: JsonObject;
  readonly previousHash: string;
  readonly recordHash: string;
  readonly occurredAt: IsoDateString;
}

export interface AuditSink {
  write(record: AuditRecord): Promise<void>;
  listRecent(limit: number): Promise<ReadonlyArray<AuditRecord>>;
}

export class InMemoryAuditSink implements AuditSink {
  private readonly records: AuditRecord[] = [];
  private readonly maxRecords: number;
  constructor(maxRecords = 5_000) {
    this.maxRecords = maxRecords;
  }
  public async write(record: AuditRecord): Promise<void> {
    this.records.unshift(record);
    if (this.records.length > this.maxRecords) this.records.length = this.maxRecords;
  }
  public async listRecent(limit: number): Promise<ReadonlyArray<AuditRecord>> {
    return this.records.slice(0, Math.max(1, limit));
  }
}

export class AuditLogger {
  private readonly sink: AuditSink;
  private lastHash = 'GENESIS';
  constructor(sink: AuditSink = new InMemoryAuditSink()) {
    this.sink = sink;
  }
  public async log(input: AuditEventInput): Promise<AuditRecord> {
    const id = generateId('aud');
    const occurredAt = nowIso();
    const severity: AuditSeverity = input.severity ?? (input.outcome === 'SUCCESS' ? 'INFO' : 'WARN');
    const previousHash = this.lastHash;
    const recordHash = sha256Hex(JSON.stringify({ id, previousHash, occurredAt, actorId: input.actorId, action: input.action, resourceType: input.resourceType, resourceId: input.resourceId, outcome: input.outcome }));
    this.lastHash = recordHash;
    const record: AuditRecord = { ...input, id, severity, metadata: input.metadata ?? {}, previousHash, recordHash, occurredAt };
    await this.sink.write(record);
    return record;
  }
  public async getRecent(limit = 50): Promise<ReadonlyArray<AuditRecord>> {
    return this.sink.listRecent(limit);
  }
}
