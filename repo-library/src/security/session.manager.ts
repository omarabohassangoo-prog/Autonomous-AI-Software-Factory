import type { EntityId, Nullable } from '../types/common.types.js';
import type { SessionPolicy, SessionRecord, SessionRotationReason } from '../types/session-cookie.types.js';
import type { AuditLogger } from '../core/audit.js';
import { AppError, UnauthorizedError } from '../core/errors.js';
import { generateId, generateSecureToken, hmacSha256Hex, nowIso, sha256Hex, timingSafeEqualHex } from '../core/helper.js';

export const DEFAULT_SESSION_POLICY: SessionPolicy = {
  idleTtlMinutes: 30,
  absoluteTtlHours: 24,
  maxConcurrentSessions: 5,
  rotateOnLogin: true,
  rotateOnPrivilegeChange: true,
  refreshRotationIntervalMinutes: 15,
};

export interface SessionStore {
  save(session: SessionRecord): Promise<void>;
  findById(sessionId: EntityId): Promise<Nullable<SessionRecord>>;
  findByTokenHash(tokenHash: string): Promise<Nullable<SessionRecord>>;
  listActiveByUser(userId: EntityId): Promise<ReadonlyArray<SessionRecord>>;
}

export class InMemorySessionStore implements SessionStore {
  private readonly byId = new Map<EntityId, SessionRecord>();
  private readonly tokenIndex = new Map<string, EntityId>();
  public async save(session: SessionRecord) {
    this.byId.set(session.id, session);
    this.tokenIndex.set(session.tokenHash, session.id);
  }
  public async findById(id: EntityId) { return this.byId.get(id) ?? null; }
  public async findByTokenHash(hash: string) {
    const id = this.tokenIndex.get(hash);
    return id ? (this.byId.get(id) ?? null) : null;
  }
  public async listActiveByUser(userId: EntityId) {
    return Array.from(this.byId.values()).filter((s) => s.userId === userId && s.status === 'ACTIVE').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
}

export interface IssuedSessionBundle {
  readonly session: SessionRecord;
  readonly accessToken: string;
  readonly refreshToken: string;
}

export class SessionManager {
  private readonly store: SessionStore;
  private readonly audit: AuditLogger;
  private readonly policy: SessionPolicy;
  private readonly hashSecret: string;

  constructor(options: { store: SessionStore; audit: AuditLogger; hashSecret: string; policy?: Partial<SessionPolicy> }) {
    this.store = options.store;
    this.audit = options.audit;
    this.hashSecret = options.hashSecret;
    this.policy = { ...DEFAULT_SESSION_POLICY, ...options.policy };
  }

  private computeExpiry(nowMs: number, absOverride?: string) {
    const idleMs = nowMs + this.policy.idleTtlMinutes * 60_000;
    const defaultAbs = nowMs + this.policy.absoluteTtlHours * 3_600_000;
    const absMs = absOverride ? Math.min(Date.parse(absOverride), defaultAbs) : defaultAbs;
    return { idleExpiresAt: new Date(Math.min(idleMs, absMs)).toISOString(), absoluteExpiresAt: new Date(absMs).toISOString() };
  }

  public async createSession(input: {
    userId: EntityId;
    roleKeys: ReadonlyArray<string>;
    fingerprintHash: string;
    ip: string;
    userAgent: string;
    requestId: string;
    rotatedFromSessionId?: EntityId;
    rotationReason?: SessionRotationReason;
    absoluteExpiresOverride?: string;
  }): Promise<IssuedSessionBundle> {
    if (!input.rotatedFromSessionId) {
      const active = await this.store.listActiveByUser(input.userId);
      const excess = active.length - (this.policy.maxConcurrentSessions - 1);
      for (let i = 0; i < excess; i += 1) {
        await this.revokeSession(active[i].id, 'MAX_CONCURRENT_EXCEEDED', input.requestId);
      }
    }
    const nowMs = Date.now();
    const createdAt = new Date(nowMs).toISOString();
    const accessToken = generateSecureToken(32);
    const refreshToken = generateSecureToken(48);
    const { idleExpiresAt, absoluteExpiresAt } = this.computeExpiry(nowMs, input.absoluteExpiresOverride);
    const session: SessionRecord = {
      id: generateId('ses'), userId: input.userId, tokenHash: sha256Hex(accessToken), refreshTokenHash: sha256Hex(refreshToken),
      status: 'ACTIVE', roleSnapshot: [...input.roleKeys], fingerprintHash: input.fingerprintHash,
      ipHash: hmacSha256Hex(input.ip, this.hashSecret), userAgentHash: hmacSha256Hex(input.userAgent, this.hashSecret),
      createdAt, lastActiveAt: createdAt, idleExpiresAt, absoluteExpiresAt, revokedAt: null, revokedReason: null,
      rotatedFromSessionId: input.rotatedFromSessionId ?? null, rotationReason: input.rotationReason ?? 'LOGIN',
    };
    await this.store.save(session);
    await this.audit.log({ actorId: session.userId, actorRole: session.roleSnapshot[0] ?? null, action: input.rotatedFromSessionId ? 'SESSION_ROTATED' : 'SESSION_CREATED', resourceType: 'session', resourceId: session.id, outcome: 'SUCCESS', requestId: input.requestId, ipHash: session.ipHash, summaryAr: input.rotatedFromSessionId ? 'تم تدوير الجلسة الأمنية.' : 'تم إنشاء جلسة دخول آمنة.' });
    return { session, accessToken, refreshToken };
  }

  public async validateAndTouch(rawAccessToken: string, requestId: string): Promise<SessionRecord> {
    if (!rawAccessToken?.trim()) throw new UnauthorizedError('Missing token.', 'رمز الجلسة غير موجود.');
    const session = await this.store.findByTokenHash(sha256Hex(rawAccessToken));
    if (!session || session.status !== 'ACTIVE') {
      throw new AppError({ code: 'SESSION_EXPIRED', statusCode: 401, message: 'Session inactive.', messageAr: 'انتهت صلاحية الجلسة أو تم إلغاؤها.' });
    }
    const nowMs = Date.now();
    if (nowMs > Date.parse(session.idleExpiresAt) || nowMs > Date.parse(session.absoluteExpiresAt)) {
      await this.store.save({ ...session, status: 'EXPIRED', revokedAt: nowIso(), revokedReason: 'TTL_EXCEEDED' });
      throw new AppError({ code: 'SESSION_EXPIRED', statusCode: 401, message: 'Session expired.', messageAr: 'انتهت صلاحية الجلسة بسبب انتهاء المهلة.' });
    }
    const { idleExpiresAt } = this.computeExpiry(nowMs, session.absoluteExpiresAt);
    const touched: SessionRecord = { ...session, lastActiveAt: new Date(nowMs).toISOString(), idleExpiresAt };
    await this.store.save(touched);
    return touched;
  }

  public async rotateSession(input: { currentSessionId: EntityId; reason: SessionRotationReason; nextRoleKeys?: ReadonlyArray<string>; fingerprintHash?: string; ip: string; userAgent: string; requestId: string; rawRefreshToken?: string }): Promise<IssuedSessionBundle> {
    const existing = await this.store.findById(input.currentSessionId);
    if (!existing || existing.status !== 'ACTIVE') throw new UnauthorizedError('Session inactive.', 'الجلسة غير نشطة.');
    if (input.rawRefreshToken !== undefined && !timingSafeEqualHex(existing.refreshTokenHash, sha256Hex(input.rawRefreshToken))) {
      await this.revokeAllForUser(existing.userId, 'REFRESH_TOKEN_REUSE_DETECTED', input.requestId);
      throw new UnauthorizedError('Refresh reuse detected.', 'رمز التحديث غير مطابق؛ تم إلغاء كافة الجلسات.');
    }
    await this.store.save({ ...existing, status: 'ROTATED', revokedAt: nowIso(), revokedReason: input.reason });
    return this.createSession({ userId: existing.userId, roleKeys: input.nextRoleKeys ?? existing.roleSnapshot, fingerprintHash: input.fingerprintHash ?? existing.fingerprintHash, ip: input.ip, userAgent: input.userAgent, requestId: input.requestId, rotatedFromSessionId: existing.id, rotationReason: input.reason, absoluteExpiresOverride: input.reason !== 'LOGIN' ? existing.absoluteExpiresAt : undefined });
  }

  public async revokeSession(sessionId: EntityId, reason: string, requestId: string): Promise<void> {
    const existing = await this.store.findById(sessionId);
    if (!existing || existing.status !== 'ACTIVE') return;
    await this.store.save({ ...existing, status: 'REVOKED', revokedAt: nowIso(), revokedReason: reason });
    await this.audit.log({ actorId: existing.userId, actorRole: existing.roleSnapshot[0] ?? null, action: 'SESSION_REVOKED', resourceType: 'session', resourceId: existing.id, outcome: 'SUCCESS', requestId, ipHash: existing.ipHash, summaryAr: 'تم إنهاء الجلسة الأمنية.' });
  }

  public async revokeAllForUser(userId: EntityId, reason: string, requestId: string): Promise<number> {
    const active = await this.store.listActiveByUser(userId);
    for (const s of active) await this.revokeSession(s.id, reason, requestId);
    return active.length;
  }
}
