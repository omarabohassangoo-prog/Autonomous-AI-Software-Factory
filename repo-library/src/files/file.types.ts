import type {
  AuditedEntity,
  EntityId,
  IsoDateString,
  Nullable,
} from '../types/common.types.js';
import type { DataScope } from '../types/user-rbac.types.js';

export type ScanStatus = 'PENDING' | 'CLEAN' | 'QUARANTINED' | 'FAILED';
export type UploadSessionStatus = 'OPEN' | 'ASSEMBLING' | 'COMPLETED' | 'ABORTED' | 'EXPIRED';
export type DownloadDisposition = 'inline' | 'attachment';

export interface FilePolicyConfig {
  readonly maxFileSizeBytes: number;
  readonly maxChunkSizeBytes: number;
  readonly allowedMimeTypes: ReadonlyArray<string>;
  readonly signedUrlTtlSeconds: number;
  readonly signingSecret: string;
  readonly requireCleanScanForDownload: boolean;
  readonly enableWatermarkOnInline: boolean;
  readonly baseDownloadEndpoint: string;
}

export interface StoredFileRecord extends AuditedEntity {
  readonly ownerId: EntityId;
  readonly ownerTeamId: Nullable<EntityId>;
  readonly originalName: string;
  readonly sanitizedName: string;
  readonly storageKey: string;
  readonly mimeType: string;
  readonly detectedMimeType: string;
  readonly extension: string;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly scanStatus: ScanStatus;
  readonly scanEngine: string;
  readonly scanDetails: Nullable<string>;
  readonly accessScope: DataScope;
  readonly isRevoked: boolean;
  readonly revokedAt: Nullable<IsoDateString>;
  readonly revokedReason: Nullable<string>;
  readonly downloadCount: number;
  readonly lastDownloadedAt: Nullable<IsoDateString>;
  readonly watermarkApplied: boolean;
}

export interface ChunkUploadSession {
  readonly uploadId: EntityId;
  readonly ownerId: EntityId;
  readonly ownerTeamId: Nullable<EntityId>;
  readonly originalName: string;
  readonly declaredMimeType: string;
  readonly totalSizeBytes: number;
  readonly chunkSizeBytes: number;
  readonly totalChunks: number;
  readonly receivedChunkIndices: ReadonlyArray<number>;
  readonly expectedSha256: Nullable<string>;
  readonly accessScope: DataScope;
  readonly status: UploadSessionStatus;
  readonly createdAt: IsoDateString;
  readonly expiresAt: IsoDateString;
}

export interface InitUploadInput {
  readonly originalName: string;
  readonly declaredMimeType: string;
  readonly totalSizeBytes: number;
  readonly chunkSizeBytes?: number;
  readonly expectedSha256?: string;
  readonly accessScope?: DataScope;
}

export interface UploadChunkInput {
  readonly uploadId: EntityId;
  readonly chunkIndex: number;
  readonly data: Uint8Array;
  readonly chunkSha256?: string;
}

export interface SignedDownloadTokenPayload {
  readonly fileId: EntityId;
  readonly requesterId: EntityId;
  readonly disposition: DownloadDisposition;
  readonly expiresAtUnix: number;
  readonly watermarkText: Nullable<string>;
}

export interface SignedDownloadDescriptor {
  readonly url: string;
  readonly token: string;
  readonly expiresAt: IsoDateString;
  readonly disposition: DownloadDisposition;
  readonly contentType: string;
  readonly fileName: string;
  readonly sha256: string;
  readonly watermarked: boolean;
}

export interface MalwareScanResult {
  readonly status: ScanStatus;
  readonly engine: string;
  readonly details: Nullable<string>;
  readonly scannedAt: IsoDateString;
}

export interface MalwareScannerHook {
  scan(buffer: Uint8Array, meta: { fileName: string; mimeType: string; sha256: string }): Promise<MalwareScanResult>;
}

export interface WatermarkHook {
  apply(
    buffer: Uint8Array,
    meta: { fileId: EntityId; mimeType: string; watermarkText: string },
  ): Promise<{ buffer: Uint8Array; applied: boolean }>;
}

export type FileAuditEventType =
  | 'UPLOAD_INIT'
  | 'UPLOAD_COMPLETED'
  | 'UPLOAD_ABORTED'
  | 'UPLOAD_REJECTED'
  | 'DOWNLOAD_SIGNED'
  | 'DOWNLOAD_STREAMED'
  | 'ACCESS_DENIED'
  | 'ACCESS_REVOKED'
  | 'FILE_DELETED';

export interface FileAuditEntry {
  readonly id: EntityId;
  readonly fileId: Nullable<EntityId>;
  readonly actorId: Nullable<EntityId>;
  readonly eventType: FileAuditEventType;
  readonly summaryAr: string;
  readonly reason: Nullable<string>;
  readonly occurredAt: IsoDateString;
}
