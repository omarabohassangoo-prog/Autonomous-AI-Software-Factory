import path from 'node:path';
import type { AuditLogger } from '../core/audit.js';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../core/errors.js';
import { generateId, nowIso } from '../core/helper.js';
import type { EntityId } from '../types/common.types.js';
import type { AuthContext } from '../types/user-rbac.types.js';
import type {
  ChunkUploadSession,
  DownloadDisposition,
  FileAuditEntry,
  FileAuditEventType,
  FilePolicyConfig,
  InitUploadInput,
  MalwareScannerHook,
  SignedDownloadDescriptor,
  StoredFileRecord,
  UploadChunkInput,
  WatermarkHook,
} from './file.types.js';
import {
  buildSafeStorageKey,
  DefaultHeuristicMalwareScanner,
  detectMimeFromMagicBytes,
  formatContentDisposition,
  NoOpWatermarkHook,
  sanitizeFileName,
  sha256Buffer,
  signDownloadToken,
  verifyDownloadToken,
  verifyMimeCompatibility,
} from './file-protection.js';

interface InternalUploadState {
  session: ChunkUploadSession;
  chunks: Map<number, Uint8Array>;
}

export interface FileStreamResult {
  readonly record: StoredFileRecord;
  readonly buffer: Uint8Array;
  readonly contentDispositionHeader: string;
  readonly contentType: string;
  readonly watermarked: boolean;
}

export interface FileVaultServiceOptions {
  readonly policy: FilePolicyConfig;
  readonly auditLogger: AuditLogger;
  readonly scanner?: MalwareScannerHook;
  readonly watermarkHook?: WatermarkHook;
}

function canActorAccessFile(actor: AuthContext, file: StoredFileRecord, intent: 'READ' | 'DELETE'): boolean {
  if (actor.primaryRoleKey === 'admin' || actor.primaryRoleKey === 'super_admin') {
    return true;
  }
  if (file.ownerId === actor.userId) {
    return true;
  }
  if (intent === 'READ' && file.accessScope === 'ALL') {
    return true;
  }
  if (intent === 'READ' && file.accessScope === 'TEAM' && actor.teamId && actor.teamId === file.ownerTeamId) {
    return true;
  }
  const requiredPerm = intent === 'DELETE' ? 'files:delete' : 'files:read';
  return actor.permissions.some((entry) => entry.permission === requiredPerm && entry.scope === 'ALL');
}

export class FileVaultService {
  private readonly policy: FilePolicyConfig;
  private readonly auditLogger: AuditLogger;
  private readonly scanner: MalwareScannerHook;
  private readonly watermarkHook: WatermarkHook;

  private readonly uploads = new Map<EntityId, InternalUploadState>();
  private readonly files = new Map<EntityId, StoredFileRecord>();
  private readonly blobs = new Map<EntityId, Uint8Array>();
  private readonly vaultAudit: FileAuditEntry[] = [];

  constructor(options: FileVaultServiceOptions) {
    this.policy = options.policy;
    this.auditLogger = options.auditLogger;
    this.scanner = options.scanner ?? new DefaultHeuristicMalwareScanner();
    this.watermarkHook = options.watermarkHook ?? new NoOpWatermarkHook();
  }

  private async recordAudit(params: {
    fileId: EntityId | null;
    actor: AuthContext | null;
    eventType: FileAuditEventType;
    summaryAr: string;
    reason?: string | null;
    outcome: 'SUCCESS' | 'FAILURE' | 'DENIED';
    requestId: string;
  }): Promise<void> {
    const entry: FileAuditEntry = {
      id: generateId('faud'),
      fileId: params.fileId,
      actorId: params.actor?.userId ?? null,
      eventType: params.eventType,
      summaryAr: params.summaryAr,
      reason: params.reason ?? null,
      occurredAt: nowIso(),
    };
    this.vaultAudit.unshift(entry);
    if (this.vaultAudit.length > 2_000) this.vaultAudit.length = 2_000;

    await this.auditLogger.log({
      actorId: params.actor?.userId ?? null,
      actorRole: params.actor?.primaryRoleKey ?? null,
      action: `FILE_${params.eventType}`,
      resourceType: 'file_vault',
      resourceId: params.fileId,
      outcome: params.outcome,
      requestId: params.requestId,
      ipHash: null,
      summaryAr: params.summaryAr,
      metadata: params.reason ? { reason: params.reason } : {},
    });
  }

  public async initUpload(
    actor: AuthContext,
    input: InitUploadInput,
    requestId: string,
  ): Promise<ChunkUploadSession> {
    if (input.totalSizeBytes <= 0 || input.totalSizeBytes > this.policy.maxFileSizeBytes) {
      await this.recordAudit({
        fileId: null,
        actor,
        eventType: 'UPLOAD_REJECTED',
        summaryAr: `تم رفض بدء رفع الملف (${input.originalName}) لتجاوز الحد المسموح للحجم.`,
        reason: 'SIZE_LIMIT_EXCEEDED',
        outcome: 'DENIED',
        requestId,
      });
      throw new BadRequestError(
        `File size exceeds limit (${this.policy.maxFileSizeBytes} bytes).`,
        'حجم الملف يتجاوز الحد الأقصى المسموح به.',
      );
    }

    const declaredMime = input.declaredMimeType.split(';')[0].trim().toLowerCase();
    if (!this.policy.allowedMimeTypes.includes(declaredMime)) {
      await this.recordAudit({
        fileId: null,
        actor,
        eventType: 'UPLOAD_REJECTED',
        summaryAr: `تم رفض بدء رفع الملف (${input.originalName}) لعدم دعم النوع (${declaredMime}).`,
        reason: 'DISALLOWED_MIME',
        outcome: 'DENIED',
        requestId,
      });
      throw new BadRequestError(
        `MIME type not allowed: ${declaredMime}`,
        'نوع الملف غير مدعوم في سياسة الأمان.',
      );
    }

    const sanitizedName = sanitizeFileName(input.originalName);
    const chunkSizeBytes = Math.min(
      Math.max(1024, input.chunkSizeBytes ?? this.policy.maxChunkSizeBytes),
      this.policy.maxChunkSizeBytes,
    );
    const totalChunks = Math.ceil(input.totalSizeBytes / chunkSizeBytes);
    const uploadId = generateId('upl');
    const createdAt = nowIso();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    const session: ChunkUploadSession = {
      uploadId,
      ownerId: actor.userId,
      ownerTeamId: actor.teamId,
      originalName: sanitizedName,
      declaredMimeType: declaredMime,
      totalSizeBytes: input.totalSizeBytes,
      chunkSizeBytes,
      totalChunks,
      receivedChunkIndices: [],
      expectedSha256: input.expectedSha256?.trim().toLowerCase() || null,
      accessScope: input.accessScope ?? 'OWN',
      status: 'OPEN',
      createdAt,
      expiresAt,
    };

    this.uploads.set(uploadId, { session, chunks: new Map() });
    await this.recordAudit({
      fileId: null,
      actor,
      eventType: 'UPLOAD_INIT',
      summaryAr: `بدء جلسة رفع مجزّأة للملف (${sanitizedName}) بعدد ${totalChunks} أجزاء.`,
      outcome: 'SUCCESS',
      requestId,
    });
    return session;
  }

  public async uploadChunk(actor: AuthContext, input: UploadChunkInput): Promise<ChunkUploadSession> {
    const state = this.uploads.get(input.uploadId);
    if (!state) {
      throw new NotFoundError('Upload session', 'جلسة الرفع');
    }
    if (state.session.ownerId !== actor.userId) {
      throw new ForbiddenError('Not upload session owner.', 'لا تملك صلاحية الرفع لهذه الجلسة.');
    }
    if (state.session.status !== 'OPEN') {
      throw new BadRequestError('Upload session is not open.', 'جلسة الرفع مغلقة ولا تقبل أجزاء جديدة.');
    }
    if (new Date(state.session.expiresAt).getTime() < Date.now()) {
      state.session = { ...state.session, status: 'EXPIRED' };
      throw new BadRequestError('Upload session expired.', 'انتهت مهلة جلسة الرفع. يرجى البدء من جديد.');
    }
    if (input.chunkIndex < 0 || input.chunkIndex >= state.session.totalChunks) {
      throw new BadRequestError('Invalid chunk index.', 'ترتيب الجزء المرسل غير صحيح.');
    }
    if (input.data.byteLength > state.session.chunkSizeBytes) {
      throw new BadRequestError('Chunk exceeds configured size.', 'حجم الجزء يتجاوز الحد المسموح.');
    }
    if (input.chunkSha256) {
      const actualChunkHash = sha256Buffer(input.data);
      if (actualChunkHash !== input.chunkSha256.trim().toLowerCase()) {
        throw new BadRequestError('Chunk SHA-256 mismatch.', 'فشل التحقق من سلامة الجزء المرفوع (SHA-256).');
      }
    }

    state.chunks.set(input.chunkIndex, input.data);
    const indices = Array.from(state.chunks.keys()).sort((a, b) => a - b);
    state.session = { ...state.session, receivedChunkIndices: indices };
    return state.session;
  }

  public async completeUpload(
    actor: AuthContext,
    uploadId: EntityId,
    requestId: string,
  ): Promise<StoredFileRecord> {
    const state = this.uploads.get(uploadId);
    if (!state) {
      throw new NotFoundError('Upload session', 'جلسة الرفع');
    }
    if (state.session.ownerId !== actor.userId) {
      throw new ForbiddenError('Not upload session owner.', 'لا تملك صلاحية إكمال جلسة الرفع.');
    }
    if (state.chunks.size !== state.session.totalChunks) {
      throw new BadRequestError(
        `Missing chunks: received ${state.chunks.size}/${state.session.totalChunks}`,
        'لم تكتمل جميع أجزاء الملف المطلوبة بعد.',
      );
    }

    state.session = { ...state.session, status: 'ASSEMBLING' };
    const totalLength = Array.from(state.chunks.values()).reduce((sum, c) => sum + c.byteLength, 0);
    if (totalLength > this.policy.maxFileSizeBytes) {
      state.session = { ...state.session, status: 'ABORTED' };
      this.uploads.delete(uploadId);
      throw new BadRequestError('Assembled file exceeds limit.', 'حجم الملف المجمّع يتجاوز الحد الأقصى.');
    }

    const assembled = new Uint8Array(totalLength);
    let offset = 0;
    for (let i = 0; i < state.session.totalChunks; i += 1) {
      const part = state.chunks.get(i);
      if (!part) {
        throw new BadRequestError(`Missing chunk ${i}`, `الجزء رقم ${i + 1} مفقود.`);
      }
      assembled.set(part, offset);
      offset += part.byteLength;
    }

    const digest = sha256Buffer(assembled);
    if (state.session.expectedSha256 && digest !== state.session.expectedSha256) {
      state.session = { ...state.session, status: 'ABORTED' };
      this.uploads.delete(uploadId);
      await this.recordAudit({
        fileId: null,
        actor,
        eventType: 'UPLOAD_REJECTED',
        summaryAr: `فشل تطابق بصمة SHA-256 للملف (${state.session.originalName}).`,
        reason: 'SHA256_MISMATCH',
        outcome: 'DENIED',
        requestId,
      });
      throw new BadRequestError('SHA-256 integrity mismatch.', 'بصمة سلامة الملف (SHA-256) غير مطابقة.');
    }

    const detectedMime = detectMimeFromMagicBytes(assembled);
    try {
      verifyMimeCompatibility(state.session.declaredMimeType, detectedMime, this.policy.allowedMimeTypes);
    } catch (err) {
      state.session = { ...state.session, status: 'ABORTED' };
      this.uploads.delete(uploadId);
      await this.recordAudit({
        fileId: null,
        actor,
        eventType: 'UPLOAD_REJECTED',
        summaryAr: `تم رفض الملف (${state.session.originalName}) بسبب عدم تطابق البصمة الرقمية للنوع.`,
        reason: 'MAGIC_BYTE_MISMATCH',
        outcome: 'DENIED',
        requestId,
      });
      throw err;
    }

    const scanResult = await this.scanner.scan(assembled, {
      fileName: state.session.originalName,
      mimeType: state.session.declaredMimeType,
      sha256: digest,
    });

    const fileId = generateId('fil');
    const storageKey = buildSafeStorageKey(actor.userId, fileId, state.session.originalName);
    const now = nowIso();
    const record: StoredFileRecord = {
      id: fileId,
      ownerId: actor.userId,
      ownerTeamId: actor.teamId,
      originalName: state.session.originalName,
      sanitizedName: state.session.originalName,
      storageKey,
      mimeType: state.session.declaredMimeType,
      detectedMimeType: detectedMime,
      extension: path.extname(state.session.originalName).toLowerCase(),
      sizeBytes: assembled.byteLength,
      sha256: digest,
      scanStatus: scanResult.status,
      scanEngine: scanResult.engine,
      scanDetails: scanResult.details,
      accessScope: state.session.accessScope,
      isRevoked: scanResult.status === 'QUARANTINED',
      revokedAt: scanResult.status === 'QUARANTINED' ? now : null,
      revokedReason: scanResult.status === 'QUARANTINED' ? 'QUARANTINED_BY_SCANNER' : null,
      downloadCount: 0,
      lastDownloadedAt: null,
      watermarkApplied: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      createdBy: actor.userId,
      updatedBy: actor.userId,
      version: 1,
    };

    this.files.set(fileId, record);
    this.blobs.set(fileId, assembled);
    state.session = { ...state.session, status: 'COMPLETED' };
    this.uploads.delete(uploadId);

    await this.recordAudit({
      fileId,
      actor,
      eventType: scanResult.status === 'QUARANTINED' ? 'UPLOAD_REJECTED' : 'UPLOAD_COMPLETED',
      summaryAr:
        scanResult.status === 'QUARANTINED'
          ? `تم عزل الملف (${record.sanitizedName}) بعد فحص البرمجيات الضارة.`
          : `اكتمل رفع وحفظ الملف (${record.sanitizedName}) بنجاح مع توثيق SHA-256.`,
      reason: scanResult.status === 'QUARANTINED' ? 'MALWARE_DETECTED' : null,
      outcome: scanResult.status === 'QUARANTINED' ? 'DENIED' : 'SUCCESS',
      requestId,
    });

    return record;
  }

  public async createSignedDownloadUrl(
    actor: AuthContext,
    fileId: EntityId,
    disposition: DownloadDisposition,
    requestId: string,
  ): Promise<SignedDownloadDescriptor> {
    const file = this.files.get(fileId);
    if (!file || file.deletedAt) {
      throw new NotFoundError('File', 'الملف المطلوب');
    }
    if (!canActorAccessFile(actor, file, 'READ')) {
      await this.recordAudit({
        fileId,
        actor,
        eventType: 'ACCESS_DENIED',
        summaryAr: `محاولة وصول غير مصرح بها إلى الملف (${file.sanitizedName}).`,
        reason: 'RBAC_DENIED',
        outcome: 'DENIED',
        requestId,
      });
      throw new ForbiddenError('Access to file denied.', 'ليس لديك صلاحية للوصول إلى هذا الملف.');
    }
    if (file.isRevoked) {
      await this.recordAudit({
        fileId,
        actor,
        eventType: 'ACCESS_DENIED',
        summaryAr: `تم رفض إصدار رابط تنزيل لملف ملغى الوصول (${file.sanitizedName}).`,
        reason: file.revokedReason ?? 'ACCESS_REVOKED',
        outcome: 'DENIED',
        requestId,
      });
      throw new ForbiddenError('File access revoked.', 'تم إلغاء صلاحية الوصول إلى هذا الملف.');
    }
    if (this.policy.requireCleanScanForDownload && file.scanStatus !== 'CLEAN') {
      throw new ForbiddenError(
        `File scan status is ${file.scanStatus}.`,
        'الملف لم يجتز الفحص الأمني بعد ولا يمكن تنزيله.',
      );
    }

    const expiresAtUnix = Math.floor(Date.now() / 1000) + this.policy.signedUrlTtlSeconds;
    const watermarkText =
      this.policy.enableWatermarkOnInline && disposition === 'inline'
        ? `نسخة مرخصة للمستخدم: ${actor.fullName} (${nowIso()})`
        : null;
    const token = signDownloadToken(
      { fileId: file.id, requesterId: actor.userId, disposition, expiresAtUnix, watermarkText },
      this.policy.signingSecret,
    );

    const url = `${this.policy.baseDownloadEndpoint}?token=${encodeURIComponent(token)}`;
    await this.recordAudit({
      fileId,
      actor,
      eventType: 'DOWNLOAD_SIGNED',
      summaryAr: `تم إصدار رابط تنزيل مؤقت (${disposition === 'inline' ? 'عرض مباشر' : 'تنزيل'}) للملف (${file.sanitizedName}).`,
      outcome: 'SUCCESS',
      requestId,
    });

    return {
      url,
      token,
      expiresAt: new Date(expiresAtUnix * 1000).toISOString(),
      disposition,
      contentType: file.mimeType,
      fileName: file.sanitizedName,
      sha256: file.sha256,
      watermarked: watermarkText !== null,
    };
  }

  public async streamBySignedToken(token: string, requestId: string): Promise<FileStreamResult> {
    const payload = verifyDownloadToken(token, this.policy.signingSecret);
    const file = this.files.get(payload.fileId);
    const rawBuffer = this.blobs.get(payload.fileId);
    if (!file || !rawBuffer || file.deletedAt) {
      throw new NotFoundError('File', 'الملف المطلوب');
    }
    if (file.isRevoked) {
      throw new ForbiddenError('File access revoked.', 'تم سحب صلاحية الوصول لهذا الملف.');
    }

    let outputBuffer = rawBuffer;
    let watermarked = false;
    if (payload.watermarkText && payload.disposition === 'inline') {
      const wm = await this.watermarkHook.apply(rawBuffer, {
        fileId: file.id,
        mimeType: file.mimeType,
        watermarkText: payload.watermarkText,
      });
      outputBuffer = wm.buffer;
      watermarked = wm.applied;
    }

    const updated: StoredFileRecord = {
      ...file,
      downloadCount: file.downloadCount + 1,
      lastDownloadedAt: nowIso(),
      watermarkApplied: file.watermarkApplied || watermarked,
      updatedAt: nowIso(),
    };
    this.files.set(file.id, updated);

    await this.recordAudit({
      fileId: file.id,
      actor: null,
      eventType: 'DOWNLOAD_STREAMED',
      summaryAr: `تم بث الملف (${file.sanitizedName}) عبر رابط موقّع (${payload.disposition}).`,
      outcome: 'SUCCESS',
      requestId,
    });

    return {
      record: updated,
      buffer: outputBuffer,
      contentDispositionHeader: formatContentDisposition(payload.disposition, file.sanitizedName),
      contentType: file.mimeType,
      watermarked,
    };
  }

  public async revokeFileAccess(
    actor: AuthContext,
    fileId: EntityId,
    reason: string,
    requestId: string,
  ): Promise<StoredFileRecord> {
    const file = this.files.get(fileId);
    if (!file || file.deletedAt) throw new NotFoundError('File', 'الملف المطلوب');
    if (!canActorAccessFile(actor, file, 'DELETE')) {
      throw new ForbiddenError('Not authorized to revoke.', 'لا تملك صلاحية إلغاء الوصول إلى هذا الملف.');
    }
    const now = nowIso();
    const updated: StoredFileRecord = {
      ...file,
      isRevoked: true,
      revokedAt: now,
      revokedReason: reason.trim() || 'MANUAL_REVOCATION',
      updatedAt: now,
      updatedBy: actor.userId,
      version: file.version + 1,
    };
    this.files.set(fileId, updated);
    await this.recordAudit({
      fileId,
      actor,
      eventType: 'ACCESS_REVOKED',
      summaryAr: `تم إلغاء صلاحية الوصول للملف (${file.sanitizedName}).`,
      reason: updated.revokedReason,
      outcome: 'SUCCESS',
      requestId,
    });
    return updated;
  }

  public listFilesForActor(actor: AuthContext): ReadonlyArray<StoredFileRecord> {
    return Array.from(this.files.values()).filter(
      (file) => !file.deletedAt && canActorAccessFile(actor, file, 'READ'),
    );
  }

  public getAuditTrail(limit = 50): ReadonlyArray<FileAuditEntry> {
    return this.vaultAudit.slice(0, Math.max(1, limit));
  }
}
