/**
 * File Vault Manager UI (Arabic RTL).
 * Supports chunked upload progress, integrity badge, signed inline/attachment downloads,
 * access revocation, and security audit trail inspection.
 */
import React, { useMemo, useState } from 'react';
import type {
  DownloadDisposition,
  FileAuditEntry,
  ScanStatus,
  StoredFileRecord,
} from './file.types.js';

export interface FileVaultManagerProps {
  files: ReadonlyArray<StoredFileRecord>;
  auditTrail: ReadonlyArray<FileAuditEntry>;
  maxFileSizeBytes: number;
  onUploadFile: (file: File, onProgress: (percent: number) => void) => Promise<void>;
  onRequestDownload: (fileId: string, disposition: DownloadDisposition) => Promise<string>;
  onRevokeAccess: (fileId: string, reason: string) => Promise<void>;
}

const SCAN_STATUS_AR: Record<ScanStatus, string> = {
  PENDING: 'قيد الفحص',
  CLEAN: 'سليم وآمن',
  QUARANTINED: 'معزول أمنيًا',
  FAILED: 'تعذر الفحص',
};

const EVENT_TYPE_AR: Record<FileAuditEntry['eventType'], string> = {
  UPLOAD_INIT: 'بدء رفع',
  UPLOAD_COMPLETED: 'اكتمال رفع',
  UPLOAD_ABORTED: 'إلغاء رفع',
  UPLOAD_REJECTED: 'رفض رفع',
  DOWNLOAD_SIGNED: 'إصدار رابط',
  DOWNLOAD_STREAMED: 'بث تنزيل',
  ACCESS_DENIED: 'رفض وصول',
  ACCESS_REVOKED: 'سحب صلاحية',
  FILE_DELETED: 'حذف ملف',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} م.ب`;
}

export const FileVaultManager: React.FC<FileVaultManagerProps> = ({
  files,
  auditTrail,
  maxFileSizeBytes,
  onUploadFile,
  onRequestDownload,
  onRevokeAccess,
}) => {
  const [activeTab, setActiveTab] = useState<'files' | 'audit'>('files');
  const [search, setSearch] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);

  const visibleFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) => f.sanitizedName.toLowerCase().includes(q) || f.mimeType.toLowerCase().includes(q),
    );
  }, [files, search]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    setStatusMessage(null);
    if (file.size > maxFileSizeBytes) {
      setErrorMessage(`حجم الملف يتجاوز الحد المسموح (${formatFileSize(maxFileSizeBytes)}).`);
      return;
    }

    setUploadProgress(0);
    try {
      await onUploadFile(file, (percent) => setUploadProgress(Math.min(100, Math.max(0, percent))));
      setStatusMessage(`تم رفع الملف (${file.name}) والتحقق من سلامته بنجاح.`);
    } catch {
      setErrorMessage('تعذر رفع الملف أو فشل التحقق الأمني.');
    } finally {
      setUploadProgress(null);
    }
  };

  const handleDownload = async (fileId: string, disposition: DownloadDisposition): Promise<void> => {
    setBusyFileId(fileId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const signedUrl = await onRequestDownload(fileId, disposition);
      setStatusMessage(
        disposition === 'inline'
          ? 'تم إصدار رابط العرض المباشر المؤقت بنجاح.'
          : 'تم إصدار رابط التنزيل الموقّع بنجاح.',
      );
      if (signedUrl) {
        const anchor = document.createElement('a');
        anchor.href = signedUrl;
        anchor.rel = 'noopener noreferrer';
        if (disposition === 'attachment') anchor.download = '';
        anchor.click();
      }
    } catch {
      setErrorMessage('تعذر إصدار رابط التنزيل. تحقق من الصلاحيات وحالة الفحص.');
    } finally {
      setBusyFileId(null);
    }
  };

  const handleRevoke = async (fileId: string): Promise<void> => {
    setBusyFileId(fileId);
    setErrorMessage(null);
    try {
      await onRevokeAccess(fileId, 'REVOKED_FROM_VAULT_UI');
      setStatusMessage('تم سحب صلاحية الوصول إلى الملف فورًا.');
    } catch {
      setErrorMessage('تعذر إلغاء صلاحية الوصول.');
    } finally {
      setBusyFileId(null);
    }
  };

  return (
    <section dir="rtl" className="w-full space-y-5">
      <header className="flex flex-col justify-between gap-3 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-[var(--color-text)]">خزنة الملفات المحمية</h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            رفع مجزّأ مع فحص البصمة الرقمية (SHA-256) ومكافحة البرمجيات الضارة وروابط تنزيل موقّعة ومؤقتة.
          </p>
        </div>

        <label className="shrink-0 cursor-pointer rounded-lg bg-[var(--color-primary)] px-4 py-2 text-center text-sm font-semibold text-white transition hover:opacity-90">
          رفع ملف محمي
          <input type="file" onChange={handleFileChange} className="hidden" />
        </label>
      </header>

      {uploadProgress !== null && (
        <div className="space-y-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="flex items-center justify-between text-xs text-[var(--color-text)]">
            <span>جارٍ رفع الأجزاء والتحقق من السلامة...</span>
            <span className="font-mono tabular-nums">{uploadProgress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-alt)]">
            <div
              className="h-full bg-[var(--color-primary)] transition-all"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {statusMessage && (
        <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-700">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700">
          {errorMessage}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('files')}
            className={`whitespace-nowrap rounded-lg px-4 py-1.5 text-xs font-semibold ${
              activeTab === 'files'
                ? 'bg-[var(--color-primary)] text-white'
                : 'border border-[var(--color-border)] text-[var(--color-text)]'
            }`}
          >
            الملفات ({files.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`whitespace-nowrap rounded-lg px-4 py-1.5 text-xs font-semibold ${
              activeTab === 'audit'
                ? 'bg-[var(--color-primary)] text-white'
                : 'border border-[var(--color-border)] text-[var(--color-text)]'
            }`}
          >
            سجل التدقيق الأمني ({auditTrail.length})
          </button>
        </div>

        {activeTab === 'files' && (
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم الملف أو نوعه..."
            className="w-full max-w-xs rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        )}
      </div>

      {activeTab === 'files' ? (
        <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <table className="min-w-full divide-y divide-[var(--color-border)] text-xs">
            <thead className="bg-[var(--color-surface-alt)] text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">اسم الملف</th>
                <th className="px-4 py-3 text-start font-semibold">الحجم</th>
                <th className="px-4 py-3 text-start font-semibold">بصمة SHA-256</th>
                <th className="px-4 py-3 text-start font-semibold">حالة الفحص</th>
                <th className="px-4 py-3 text-start font-semibold">التنزيلات</th>
                <th className="px-4 py-3 text-end font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {visibleFiles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                    لا توجد ملفات مطابقة في الخزنة حاليًا.
                  </td>
                </tr>
              ) : (
                visibleFiles.map((file) => {
                  const isBusy = busyFileId === file.id;
                  const disabledDownload = isBusy || file.isRevoked || file.scanStatus !== 'CLEAN';
                  return (
                    <tr key={file.id}>
                      <td className="px-4 py-3">
                        <p dir="ltr" className="text-end font-medium text-[var(--color-text)]">
                          {file.sanitizedName}
                        </p>
                        <p dir="ltr" className="text-end text-[10px] text-[var(--color-text-muted)]">
                          {file.mimeType}
                        </p>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-[var(--color-text-muted)]">
                        {formatFileSize(file.sizeBytes)}
                      </td>
                      <td dir="ltr" className="px-4 py-3 text-end font-mono text-[10px] text-[var(--color-text-muted)]">
                        {file.sha256.slice(0, 14)}...
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--color-text)]">
                        {file.isRevoked ? 'ملغى الوصول' : SCAN_STATUS_AR[file.scanStatus]}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-[var(--color-text-muted)]">
                        {file.downloadCount}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={disabledDownload}
                            onClick={() => handleDownload(file.id, 'inline')}
                            className="rounded-md border border-[var(--color-border)] px-2.5 py-1 font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)] disabled:opacity-40"
                          >
                            معاينة
                          </button>
                          <button
                            type="button"
                            disabled={disabledDownload}
                            onClick={() => handleDownload(file.id, 'attachment')}
                            className="rounded-md border border-[var(--color-border)] px-2.5 py-1 font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)] disabled:opacity-40"
                          >
                            تنزيل
                          </button>
                          {!file.isRevoked && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRevoke(file.id)}
                              className="rounded-md border border-red-500/40 px-2.5 py-1 font-semibold text-red-600 hover:bg-red-500/10 disabled:opacity-40"
                            >
                              سحب
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <table className="min-w-full divide-y divide-[var(--color-border)] text-xs">
            <thead className="bg-[var(--color-surface-alt)] text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">التوقيت</th>
                <th className="px-4 py-3 text-start font-semibold">الحدث</th>
                <th className="px-4 py-3 text-start font-semibold">التفاصيل</th>
                <th className="px-4 py-3 text-start font-semibold">السبب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {auditTrail.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 tabular-nums text-[var(--color-text-muted)]">
                    {entry.occurredAt.slice(0, 19).replace('T', ' ')}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[var(--color-primary)]">
                    {EVENT_TYPE_AR[entry.eventType]}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text)]">{entry.summaryAr}</td>
                  <td dir="ltr" className="px-4 py-3 text-end font-mono text-[10px] text-[var(--color-text-muted)]">
                    {entry.reason ?? '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
