/**
 * Shared File Manager Page (Arabic RTL) with upload callback, search, and delete control.
 */
import React, { useMemo, useState } from 'react';

export interface ManagedFileRecord {
  id: string;
  name: string;
  mimeType: string;
  sizeLabel: string;
  uploadedAtAr: string;
  folderAr: string;
}

export interface FileManagerPageProps {
  files: ReadonlyArray<ManagedFileRecord>;
  onUpload?: (file: File) => void;
  onDownload?: (fileId: string) => void;
  onDelete?: (fileId: string) => void;
}

export const FileManagerPage: React.FC<FileManagerPageProps> = ({
  files,
  onUpload,
  onDownload,
  onDelete,
}) => {
  const [query, setQuery] = useState<string>('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) => f.name.toLowerCase().includes(q) || f.folderAr.toLowerCase().includes(q)
    );
  }, [files, query]);

  const handleFilePick = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const selected = event.target.files?.[0];
    if (selected) {
      onUpload?.(selected);
      event.target.value = '';
    }
  };

  return (
    <div dir="rtl" className="mx-auto w-full max-w-5xl space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">مدير الملفات</h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            رفع المستندات وتنظيمها وتنزيلها بأمان.
          </p>
        </div>

        <label className="cursor-pointer rounded-lg bg-[var(--color-primary)] px-4 py-2 text-center text-sm font-semibold text-white transition hover:opacity-90">
          رفع ملف جديد
          <input type="file" onChange={handleFilePick} className="hidden" />
        </label>
      </header>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="ابحث باسم الملف أو المجلد..."
        className="w-full max-w-md rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
      />

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-text-muted)]">
          لا توجد ملفات مطابقة حاليًا.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <table className="min-w-full divide-y divide-[var(--color-border)] text-sm">
            <thead className="bg-[var(--color-surface-alt)] text-xs text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">اسم الملف</th>
                <th className="px-4 py-3 text-start font-semibold">المجلد</th>
                <th className="px-4 py-3 text-start font-semibold">الحجم</th>
                <th className="px-4 py-3 text-start font-semibold">تاريخ الرفع</th>
                <th className="px-4 py-3 text-end font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {filtered.map((file) => (
                <tr key={file.id}>
                  <td dir="ltr" className="px-4 py-3 text-end font-medium text-[var(--color-text)]">
                    {file.name}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">{file.folderAr}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[var(--color-text-muted)]">
                    {file.sizeLabel}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[var(--color-text-muted)]">
                    {file.uploadedAtAr}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onDownload?.(file.id)}
                        className="rounded-md border border-[var(--color-border)] px-3 py-1 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
                      >
                        تنزيل
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete?.(file.id)}
                        className="rounded-md border border-red-500/40 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-500/10"
                      >
                        حذف
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
