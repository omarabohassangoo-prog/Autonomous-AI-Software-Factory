import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  DerivationManifestSummary,
  GapAnalysisItem,
  ProjectRecord,
} from '../src/types/factory.js';

export const MASTER_REPO_VERSION = 'v1.1.0';
export const MASTER_REPO_ROOT = path.resolve(process.cwd(), 'repo-library');
export const WORKSPACES_ROOT = path.resolve(process.cwd(), 'workspaces');

export class RepositoryMutationForbiddenError extends Error {
  public readonly code = 'REPOSITORY_MUTATION_FORBIDDEN';
  public readonly statusCode = 403;

  constructor(attemptedPath: string, reason = 'Direct writes to the immutable Master Repository are forbidden.') {
    super(`REPOSITORY_MUTATION_FORBIDDEN: ${reason} (${attemptedPath})`);
    this.name = 'RepositoryMutationForbiddenError';
  }
}

function sha256Buffer(content: Buffer | string): string {
  return `sha256:${crypto.createHash('sha256').update(content).digest('hex')}`;
}

function normalizeRel(rawPath: string): string {
  return rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
}

function walkRepoFiles(dirPath: string, root: string, out: string[]): void {
  if (!fs.existsSync(dirPath)) return;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) walkRepoFiles(fullPath, root, out);
    else if (entry.isFile()) out.push(normalizeRel(path.relative(root, fullPath)));
  }
}

export function computeMasterRepoChecksum(): {
  version: string;
  fileCount: number;
  bundleSha256: string;
} {
  const relPaths: string[] = [];
  walkRepoFiles(MASTER_REPO_ROOT, MASTER_REPO_ROOT, relPaths);
  relPaths.sort((a, b) => a.localeCompare(b));

  const parts: string[] = [];
  for (const rel of relPaths) {
    const raw = fs.readFileSync(path.join(MASTER_REPO_ROOT, rel));
    parts.push(`${rel}:${sha256Buffer(raw)}`);
  }

  return {
    version: MASTER_REPO_VERSION,
    fileCount: relPaths.length,
    bundleSha256: sha256Buffer(parts.join('|')),
  };
}

export function assertWritableInWorkspace(projectId: string, targetPath: string): string {
  const safeProjectId = projectId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeProjectId || !targetPath || targetPath.includes('\0') || targetPath.includes('..')) {
    throw new RepositoryMutationForbiddenError(targetPath, 'Unsafe or traversal path rejected.');
  }

  const workspaceRoot = path.resolve(WORKSPACES_ROOT, safeProjectId);
  const resolvedTarget = path.resolve(workspaceRoot, normalizeRel(targetPath));

  if (
    resolvedTarget === MASTER_REPO_ROOT ||
    resolvedTarget.startsWith(MASTER_REPO_ROOT + path.sep)
  ) {
    throw new RepositoryMutationForbiddenError(
      resolvedTarget,
      'Attempted write directly into read-only Master Repository.',
    );
  }

  if (!resolvedTarget.startsWith(workspaceRoot + path.sep)) {
    throw new RepositoryMutationForbiddenError(
      resolvedTarget,
      'Attempted write outside isolated project workspace.',
    );
  }

  return resolvedTarget;
}

export function buildGapAnalysisReport(
  project: ProjectRecord,
  entities: Array<{ key: string; labelAr: string }>,
): GapAnalysisItem[] {
  const items: GapAnalysisItem[] = [
    {
      moduleKey: 'src/core & src/types',
      labelAr: 'العقود الأساسية وطبقات الخلفية وملف التدقيق',
      classification: 'REUSED_FROM_REPO',
      sourceRef: 'template-library/src/core/',
      reasonAr: 'منسوخ كما هو من مخزن المصنع الخام دون إعادة كتابة.',
    },
    {
      moduleKey: 'src/security',
      labelAr: 'الجلسات وبصمة المتصفح والكوكيز وحماية CSRF وRBAC',
      classification: 'REUSED_FROM_REPO',
      sourceRef: 'template-library/src/security/',
      reasonAr: 'وحدة أمان معتمدة تُعاد كما هي مع ربط أسرار البيئة فقط.',
    },
    {
      moduleKey: 'src/files',
      labelAr: 'خزنة رفع وتنزيل وحماية الملفات (Magic Bytes + SHA-256)',
      classification: 'REUSED_FROM_REPO',
      sourceRef: 'template-library/src/files/',
      reasonAr: 'منسوخة جاهزة مع ضبط حدود الحجم ومهلة الروابط الموقّعة.',
    },
    {
      moduleKey: 'src/crud',
      labelAr: 'قالب CRUD (limit/next/prev) وحقول Lookup وصلاحيات الملكية',
      classification: 'REUSED_FROM_REPO',
      sourceRef: 'template-library/src/crud/',
      reasonAr: 'منسوخة جاهزة لتُستدعى في كافة كيانات المشروع.',
    },
    {
      moduleKey: 'src/notifications',
      labelAr: 'خطاف إشعار المستفيد ومحرك القنوات الست',
      classification: 'REUSED_FROM_REPO',
      sourceRef: 'template-library/src/notifications/',
      reasonAr: 'محرك جاهز غير معطِّل مع ساعات هدوء وإعادة محاولة.',
    },
    {
      moduleKey: 'src/printing & src/reporting',
      labelAr: 'قوالب الطباعة (A4/A5/حراري) ومحرك التقارير والتصدير',
      classification: 'REUSED_FROM_REPO',
      sourceRef: 'template-library/src/printing/',
      reasonAr: 'وحدات جاهزة تُربط مباشرة ببيانات المشروع المشتق.',
    },
    {
      moduleKey: 'src/theme & src/layout',
      labelAr: `تخصيص الهوية واللغات (${project.enabledLocales.join(', ')}) والأنماط (${project.enabledThemes.length})`,
      classification: 'MODIFIED_IN_DERIVATION',
      sourceRef: 'workspaces/' + project.id + '/src/theme/',
      reasonAr: `تعديل النسخة المشتقة فقط لحقن اسم المشروع (${project.projectNameAr}) والسمات المختارة.`,
    },
    {
      moduleKey: 'src/pages/dashboard',
      labelAr: `تخصيص لوحات التحكم الديناميكية لـ ${project.userRoles.length} أدوار`,
      classification: 'MODIFIED_IN_DERIVATION',
      sourceRef: 'workspaces/' + project.id + '/src/pages/dashboard/',
      reasonAr: 'تهيئة مصفوفة الصلاحيات والقوائم الجانبية داخل النسخة المشتقة فقط.',
    },
    {
      moduleKey: 'src/services',
      labelAr: `إعدادات الخدمات المدمجة (${project.enabledServices.join(', ')})`,
      classification: 'MODIFIED_IN_DERIVATION',
      sourceRef: 'workspaces/' + project.id + '/src/services/',
      reasonAr: 'ضبط قوالب ومزودي الخدمات داخل ملفات البيئة والنسخة المشتقة.',
    },
  ];

  for (const entity of entities) {
    items.push({
      moduleKey: `domain.${entity.key}`,
      labelAr: `منطق الأعمال والـ API والواجهة لكيان: ${entity.labelAr}`,
      classification: 'NEW_TO_GENERATE',
      sourceRef: `workspaces/${project.id}/src/domain/${entity.key}/`,
      reasonAr: 'ميزة خاصة بالمشروع غير موجودة في المخزن الخام؛ تُولَّد وتُربط داخل النسخة المشتقة فقط.',
    });
  }

  return items;
}

export function createDerivedWorkspaceForProject(
  project: ProjectRecord,
): { manifestSummary: DerivationManifestSummary; manifestJson: string } {
  const safeProjectId = project.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const preCheck = computeMasterRepoChecksum();
  const workspaceRoot = path.resolve(WORKSPACES_ROOT, safeProjectId);
  fs.mkdirSync(workspaceRoot, { recursive: true });

  const relPaths: string[] = [];
  walkRepoFiles(MASTER_REPO_ROOT, MASTER_REPO_ROOT, relPaths);
  relPaths.sort((a, b) => a.localeCompare(b));

  const clonedModules: Array<{
    path: string;
    sourceSha256: string;
    status: 'CLONED_AS_IS' | 'CUSTOMIZED_IN_DERIVATION';
    sizeBytes: number;
  }> = [];

  for (const rel of relPaths) {
    const src = path.join(MASTER_REPO_ROOT, rel);
    const dst = assertWritableInWorkspace(safeProjectId, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    const raw = fs.readFileSync(src);
    fs.writeFileSync(dst, raw);

    const isCustomized =
      rel.startsWith('src/theme/') ||
      rel.startsWith('src/services/') ||
      rel.startsWith('src/pages/dashboard/');

    clonedModules.push({
      path: rel,
      sourceSha256: sha256Buffer(raw),
      status: isCustomized ? 'CUSTOMIZED_IN_DERIVATION' : 'CLONED_AS_IS',
      sizeBytes: raw.byteLength,
    });
  }

  const generatedMissing = (project.gapAnalysis ?? [])
    .filter((item) => item.classification === 'NEW_TO_GENERATE')
    .map((item) => ({
      moduleKey: item.moduleKey,
      path: item.sourceRef,
      reasonAr: item.reasonAr,
    }));

  const postCheck = computeMasterRepoChecksum();
  const integrityOk =
    preCheck.bundleSha256 === postCheck.bundleSha256 &&
    preCheck.fileCount === postCheck.fileCount;

  const now = new Date().toISOString();
  const fullManifest = {
    manifest_version: '1.0.0',
    source_repo_version: MASTER_REPO_VERSION,
    project_id: safeProjectId,
    workspace_path: `workspaces/${safeProjectId}/`,
    cloned_modules: clonedModules,
    generated_missing_modules: generatedMissing,
    checksums: {
      master_bundle_sha256: preCheck.bundleSha256,
      verified_post_derivation_sha256: postCheck.bundleSha256,
      master_repo_integrity: integrityOk,
    },
    created_at: now,
  };

  const manifestJson = JSON.stringify(fullManifest, null, 2);
  const manifestDst = assertWritableInWorkspace(safeProjectId, 'derivation-manifest.json');
  fs.writeFileSync(manifestDst, manifestJson, 'utf8');

  const manifestSummary: DerivationManifestSummary = {
    sourceRepoVersion: MASTER_REPO_VERSION,
    workspacePath: `workspaces/${safeProjectId}/`,
    masterBundleSha256: preCheck.bundleSha256,
    verifiedSha256: postCheck.bundleSha256,
    masterRepoIntegrity: integrityOk,
    clonedCount: clonedModules.length,
    customizedCount: clonedModules.filter((m) => m.status === 'CUSTOMIZED_IN_DERIVATION').length,
    generatedMissingCount: generatedMissing.length,
    createdAt: now,
  };

  return { manifestSummary, manifestJson };
}

export function verifyMasterRepoAgainstHash(expectedSha256: string | null): {
  masterRepoIntegrity: boolean;
  expectedSha256: string | null;
  actualSha256: string;
  fileCount: number;
  checkedAt: string;
} {
  const current = computeMasterRepoChecksum();
  const ok = !expectedSha256 || current.bundleSha256 === expectedSha256;
  return {
    masterRepoIntegrity: ok,
    expectedSha256,
    actualSha256: current.bundleSha256,
    fileCount: current.fileCount,
    checkedAt: new Date().toISOString(),
  };
}
