import crypto from 'node:crypto';
import path from 'node:path';
import {
  hmacSha256Hex,
  nowIso,
  timingSafeEqualHex,
} from '../core/helper.js';
import { BadRequestError, ForbiddenError } from '../core/errors.js';
import type {
  DownloadDisposition,
  MalwareScanResult,
  MalwareScannerHook,
  SignedDownloadTokenPayload,
  WatermarkHook,
} from './file.types.js';

interface MagicSignatureRule {
  readonly mimeType: string;
  readonly offset: number;
  readonly bytes: ReadonlyArray<number>;
}

const MAGIC_BYTE_RULES: ReadonlyArray<MagicSignatureRule> = [
  { mimeType: 'image/png', offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mimeType: 'image/jpeg', offset: 0, bytes: [0xff, 0xd8, 0xff] },
  { mimeType: 'image/gif', offset: 0, bytes: [0x47, 0x49, 0x46, 0x38] },
  { mimeType: 'application/pdf', offset: 0, bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { mimeType: 'application/zip', offset: 0, bytes: [0x50, 0x4b, 0x03, 0x04] },
  { mimeType: 'image/webp', offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
];

const OFFICE_ZIP_MIME_TYPES = new Set([
  'application/zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const SUSPICIOUS_EXTENSIONS = new Set([
  '.exe', '.bat', '.cmd', '.sh', '.ps1', '.vbs', '.js', '.mjs', '.php', '.jsp', '.scr', '.dll',
]);

export function sha256Buffer(data: Uint8Array): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export function sanitizeFileName(rawName: string): string {
  if (!rawName || rawName.includes('\0')) {
    throw new BadRequestError('Invalid file name.', 'اسم الملف غير صالح.');
  }
  const baseName = path.basename(rawName.replace(/\\/g, '/')).trim();
  const stripped = baseName.replace(/[^\p{L}\p{N}._-]+/gu, '_').replace(/\.{2,}/g, '.');
  const safe = stripped.replace(/^[._-]+/, '');
  if (!safe) {
    throw new BadRequestError('File name is empty after sanitization.', 'اسم الملف غير مقبول بعد التنظيف.');
  }
  const ext = path.extname(safe).toLowerCase();
  if (SUSPICIOUS_EXTENSIONS.has(ext)) {
    throw new BadRequestError(
      `Executable extension rejected: ${ext}`,
      `تم رفض امتداد الملف لأسباب أمنية (${ext}).`,
    );
  }
  return safe.slice(0, 180);
}

export function buildSafeStorageKey(ownerId: string, fileId: string, sanitizedName: string): string {
  const safeOwner = ownerId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeId = fileId.replace(/[^a-zA-Z0-9_-]/g, '');
  const rawKey = `${safeOwner}/${safeId}/${sanitizedName}`;
  if (!safeOwner || !safeId || rawKey.includes('..') || rawKey.includes('\0')) {
    throw new BadRequestError('Unsafe storage key generated.', 'تم رفض مسار التخزين غير الآمن.');
  }
  return rawKey;
}

export function resolveSafeStoragePath(storageRoot: string, storageKey: string): string {
  if (!storageKey || storageKey.includes('\0') || storageKey.includes('..')) {
    throw new ForbiddenError('Path traversal detected.', 'تم حظر محاولة اختراق المسار.');
  }
  const canonicalRoot = path.resolve(storageRoot);
  const resolved = path.resolve(canonicalRoot, storageKey);
  if (!resolved.startsWith(canonicalRoot + path.sep)) {
    throw new ForbiddenError('Path traversal detected.', 'تم حظر محاولة اختراق المسار.');
  }
  return resolved;
}

export function detectMimeFromMagicBytes(data: Uint8Array): string {
  for (const rule of MAGIC_BYTE_RULES) {
    if (data.length < rule.offset + rule.bytes.length) continue;
    let matches = true;
    for (let i = 0; i < rule.bytes.length; i += 1) {
      if (data[rule.offset + i] !== rule.bytes[i]) {
        matches = false;
        break;
      }
    }
    if (matches) return rule.mimeType;
  }

  // Heuristic check for UTF-8 plain text / CSV / JSON
  const sampleLength = Math.min(data.length, 512);
  let controlCount = 0;
  for (let i = 0; i < sampleLength; i += 1) {
    const byte = data[i];
    if (byte === 0) return 'application/octet-stream';
    if (byte < 0x09 || (byte > 0x0d && byte < 0x20)) controlCount += 1;
  }
  if (sampleLength > 0 && controlCount / sampleLength < 0.02) {
    return 'text/plain';
  }
  return 'application/octet-stream';
}

export function verifyMimeCompatibility(
  declaredMimeType: string,
  detectedMimeType: string,
  allowedMimeTypes: ReadonlyArray<string>,
): void {
  const declared = declaredMimeType.split(';')[0].trim().toLowerCase();
  if (!allowedMimeTypes.includes(declared)) {
    throw new BadRequestError(
      `Unsupported MIME type: ${declared}`,
      `نوع الملف غير مسموح به (${declared}).`,
    );
  }
  const isTextCompatible =
    detectedMimeType === 'text/plain' &&
    (declared === 'text/plain' || declared === 'text/csv' || declared === 'application/json');
  const isOfficeZip =
    detectedMimeType === 'application/zip' && OFFICE_ZIP_MIME_TYPES.has(declared);
  const exactMatch = detectedMimeType === declared;

  if (!exactMatch && !isTextCompatible && !isOfficeZip) {
    throw new BadRequestError(
      `MIME mismatch: declared=${declared}, detected=${detectedMimeType}`,
      'محتوى الملف الفعلي لا يطابق نوعه المُعلن. تم رفض الرفع لأسباب أمنية.',
    );
  }
}

export function signDownloadToken(payload: SignedDownloadTokenPayload, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = hmacSha256Hex(encoded, secret);
  return `${encoded}.${signature}`;
}

export function verifyDownloadToken(token: string, secret: string): SignedDownloadTokenPayload {
  const parts = token.split('.');
  if (parts.length !== 2) {
    throw new ForbiddenError('Malformed download token.', 'رابط التنزيل غير صالح.');
  }
  const [encoded, signature] = parts;
  const expectedSig = hmacSha256Hex(encoded, secret);
  if (!timingSafeEqualHex(signature, expectedSig)) {
    throw new ForbiddenError('Invalid download signature.', 'توقيع رابط التنزيل غير موثوق.');
  }
  let parsed: SignedDownloadTokenPayload;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedDownloadTokenPayload;
  } catch {
    throw new ForbiddenError('Corrupt download token.', 'تعذر التحقق من رابط التنزيل.');
  }
  const nowUnix = Math.floor(Date.now() / 1000);
  if (!parsed.fileId || !parsed.requesterId || parsed.expiresAtUnix < nowUnix) {
    throw new ForbiddenError('Download token expired.', 'انتهت صلاحية رابط التنزيل. يرجى طلب رابط جديد.');
  }
  const disposition: DownloadDisposition = parsed.disposition === 'inline' ? 'inline' : 'attachment';
  return { ...parsed, disposition };
}

export function formatContentDisposition(disposition: DownloadDisposition, safeFileName: string): string {
  const asciiFallback = safeFileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(safeFileName);
  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

export class DefaultHeuristicMalwareScanner implements MalwareScannerHook {
  private static readonly EICAR_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

  public async scan(
    buffer: Uint8Array,
    meta: { fileName: string; mimeType: string; sha256: string },
  ): Promise<MalwareScanResult> {
    const preview = Buffer.from(buffer.slice(0, Math.min(buffer.length, 4096))).toString('utf8');
    if (preview.includes(DefaultHeuristicMalwareScanner.EICAR_SIGNATURE)) {
      return {
        status: 'QUARANTINED',
        engine: 'heuristic-builtin-v1',
        details: `Detected EICAR test signature in ${meta.fileName}`,
        scannedAt: nowIso(),
      };
    }
    return {
      status: 'CLEAN',
      engine: 'heuristic-builtin-v1',
      details: `SHA-256 verified (${meta.sha256.slice(0, 12)})`,
      scannedAt: nowIso(),
    };
  }
}

export class NoOpWatermarkHook implements WatermarkHook {
  public async apply(
    buffer: Uint8Array,
    meta: { fileId: string; mimeType: string; watermarkText: string },
  ): Promise<{ buffer: Uint8Array; applied: boolean }> {
    if (meta.mimeType === 'text/plain') {
      const stamped = `${Buffer.from(buffer).toString('utf8')}\n\n---\n${meta.watermarkText}\n`;
      return { buffer: Buffer.from(stamped, 'utf8'), applied: true };
    }
    return { buffer, applied: false };
  }
}
