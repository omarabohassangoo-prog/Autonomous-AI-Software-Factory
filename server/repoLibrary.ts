import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface RepoLibraryBatchSummary {
  batch: number;
  labelAr: string;
  fileCount: number;
}

export interface RepoLibraryFileMeta {
  path: string;
  batch: number;
  batchLabelAr: string;
  sizeBytes: number;
  lineCount: number;
  sha256: string;
}

export interface RepoLibraryCatalog {
  totalFiles: number;
  totalBytes: number;
  batches: RepoLibraryBatchSummary[];
  files: RepoLibraryFileMeta[];
}

export interface RepoLibraryFileContent {
  path: string;
  content: string;
  sizeBytes: number;
  lineCount: number;
  sha256: string;
}

export interface RepoLibraryZipEntry {
  archivePath: string;
  relativePath: string;
  content: string;
  sha256: string;
  sizeBytes: number;
}

const LIBRARY_ROOT = path.resolve(process.cwd(), 'repo-library');

const BATCH_LABELS_AR: Record<number, string> = {
  1: 'الدفعة 1: العقود والنواة البرمجية',
  2: 'الدفعة 2: الجلسات والأمان وملفات الارتباط',
  3: 'الدفعة 3: محرك الخدمات والقوالب',
  4: 'الدفعة 4: السمات والهيكل والتنقل',
  5: 'الدفعة 5: الصفحات العامة والمصادقة',
  6: 'الدفعة 6: لوحات التحكم والصفحات المشتركة',
  7: 'الدفعة 7: الملفات وCRUD والبحث والصلاحيات',
  8: 'الدفعة 8: الإشعارات والطباعة والتقارير',
  9: 'الدفعة 9: الإعلانات والتحليلات وSEO',
  10: 'الدفعة 10: محرك الروابط الداخلية Spider',
};

const ALLOWED_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.json', '.md', '.css']);

function sha256Hex(content: string): string {
  return `sha256:${crypto.createHash('sha256').update(content, 'utf8').digest('hex')}`;
}

function classifyBatch(relPath: string): number {
  const normalized = relPath.replace(/\\/g, '/');
  if (normalized.startsWith('src/types/') || normalized.startsWith('src/core/')) {
    return 1;
  }
  if (normalized.startsWith('src/security/')) {
    return 2;
  }
  if (
    normalized.startsWith('src/services/growth/') ||
    normalized.startsWith('src/pages/admin/growth/')
  ) {
    return 9;
  }
  if (normalized.startsWith('src/services/')) {
    return 3;
  }
  if (normalized.startsWith('src/seo/spider/')) {
    return 10;
  }
  if (normalized.startsWith('src/theme/') || normalized.startsWith('src/layout/')) {
    return 4;
  }
  if (normalized.startsWith('src/pages/public/') || normalized.startsWith('src/pages/auth/')) {
    return 5;
  }
  if (normalized.startsWith('src/pages/dashboard/') || normalized.startsWith('src/pages/shared/')) {
    return 6;
  }
  if (normalized.startsWith('src/files/') || normalized.startsWith('src/crud/')) {
    return 7;
  }
  if (
    normalized.startsWith('src/notifications/') ||
    normalized.startsWith('src/printing/') ||
    normalized.startsWith('src/reporting/')
  ) {
    return 8;
  }
  return 1;
}

function walkLibraryFiles(dirPath: string, results: string[]): void {
  if (!fs.existsSync(dirPath)) return;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkLibraryFiles(fullPath, results);
      continue;
    }
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) continue;
    const relPath = path.relative(LIBRARY_ROOT, fullPath).replace(/\\/g, '/');
    results.push(relPath);
  }
}

export function listRepoLibraryCatalog(): RepoLibraryCatalog {
  const relPaths: string[] = [];
  walkLibraryFiles(LIBRARY_ROOT, relPaths);
  relPaths.sort((a, b) => {
    const batchDiff = classifyBatch(a) - classifyBatch(b);
    return batchDiff !== 0 ? batchDiff : a.localeCompare(b);
  });

  const batchCounts = new Map<number, number>();
  for (let b = 1; b <= 10; b += 1) {
    batchCounts.set(b, 0);
  }

  let totalBytes = 0;
  const files: RepoLibraryFileMeta[] = [];

  for (const relPath of relPaths) {
    const fullPath = path.join(LIBRARY_ROOT, relPath);
    const content = fs.readFileSync(fullPath, 'utf8');
    const sizeBytes = Buffer.byteLength(content, 'utf8');
    const lineCount = content.length === 0 ? 0 : content.split(/\r?\n/).length;
    const batch = classifyBatch(relPath);

    batchCounts.set(batch, (batchCounts.get(batch) ?? 0) + 1);
    totalBytes += sizeBytes;

    files.push({
      path: relPath,
      batch,
      batchLabelAr: BATCH_LABELS_AR[batch] ?? BATCH_LABELS_AR[1],
      sizeBytes,
      lineCount,
      sha256: sha256Hex(content),
    });
  }

  const batches: RepoLibraryBatchSummary[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((batch) => ({
    batch,
    labelAr: BATCH_LABELS_AR[batch],
    fileCount: batchCounts.get(batch) ?? 0,
  }));

  return {
    totalFiles: files.length,
    totalBytes,
    batches,
    files,
  };
}

export function readRepoLibraryFile(relativePath: string): RepoLibraryFileContent | null {
  if (typeof relativePath !== 'string' || !relativePath.trim()) {
    return null;
  }
  if (relativePath.includes('\0') || relativePath.includes('..')) {
    return null;
  }

  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || path.isAbsolute(relativePath)) {
    return null;
  }

  const resolved = path.resolve(LIBRARY_ROOT, normalized);
  if (!resolved.startsWith(LIBRARY_ROOT + path.sep)) {
    return null;
  }

  const ext = path.extname(resolved).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return null;
  }

  try {
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) {
      return null;
    }
    const content = fs.readFileSync(resolved, 'utf8');
    const canonicalRel = path.relative(LIBRARY_ROOT, resolved).replace(/\\/g, '/');
    return {
      path: canonicalRel,
      content,
      sizeBytes: Buffer.byteLength(content, 'utf8'),
      lineCount: content.length === 0 ? 0 : content.split(/\r?\n/).length,
      sha256: sha256Hex(content),
    };
  } catch {
    return null;
  }
}

export function loadRepoLibraryFilesForZip(): RepoLibraryZipEntry[] {
  const relPaths: string[] = [];
  walkLibraryFiles(LIBRARY_ROOT, relPaths);
  relPaths.sort((a, b) => a.localeCompare(b));

  const entries: RepoLibraryZipEntry[] = [];
  for (const relPath of relPaths) {
    const resolved = path.resolve(LIBRARY_ROOT, relPath);
    if (!resolved.startsWith(LIBRARY_ROOT + path.sep)) {
      continue;
    }
    const content = fs.readFileSync(resolved, 'utf8');
    entries.push({
      archivePath: `template-library/${relPath}`,
      relativePath: relPath,
      content,
      sha256: sha256Hex(content),
      sizeBytes: Buffer.byteLength(content, 'utf8'),
    });
  }

  return entries;
}
