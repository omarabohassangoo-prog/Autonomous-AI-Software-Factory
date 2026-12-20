import crypto from 'node:crypto';
import JSZip from 'jszip';
import type { CohesionAuditReport, ProjectRecord } from '../src/types/factory.js';
import { assembleCohesiveProjectFiles } from './cohesivePackager.js';
import { runZipCohesionAudit } from './zipCohesionVerifier.js';
import { loadRepoLibraryFilesForZip } from './repoLibrary.js';
import { REPOSITORY_SPECS } from './annexSpecs.js';
import { MASTER_REPO_VERSION, verifyMasterRepoAgainstHash } from './derivation.js';

export function sha256Hex(content: string | Buffer): string {
  return `sha256:${crypto.createHash('sha256').update(content).digest('hex')}`;
}

export function sanitizeArchivePath(rawPath: string): string {
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('..') || normalized.includes('\0')) {
    throw new Error(`Unsafe archive path rejected: ${rawPath}`);
  }
  return normalized;
}

export async function buildProjectZipBuffer(project: ProjectRecord): Promise<{
  buffer: Buffer;
  filename: string;
  zipSha256: string;
  fileCount: number;
  cohesionAudit: CohesionAuditReport;
  manifest: Record<string, unknown>;
}> {
  const zip = new JSZip();
  const safeSlug = project.slug.replace(/[^a-z0-9-_]/gi, '-').toLowerCase() || 'factory-project';
  const filename = `${safeSlug}-v${project.currentVersion}.zip`;

  const cohesiveFiles = assembleCohesiveProjectFiles(project);
  const cohesionAudit = runZipCohesionAudit(project, cohesiveFiles);

  const fileManifest: Array<{ path: string; sha256: string; sizeBytes: number; category: string }> = [];

  for (const file of cohesiveFiles) {
    const cleanPath = sanitizeArchivePath(file.path);
    zip.file(cleanPath, file.content, { date: new Date('2026-12-20T00:00:00Z') });
    fileManifest.push({
      path: cleanPath,
      sha256: file.sha256,
      sizeBytes: file.sizeBytes,
      category: file.category,
    });
  }

  const gateSummary: Record<string, string> = {};
  for (const stage of project.stages) {
    if (stage.gate) {
      gateSummary[stage.gate.gateCode] = stage.gate.verdict;
    }
  }

  const specComplianceMap: Record<string, string> = {};
  for (const item of project.specCompliance ?? []) {
    specComplianceMap[item.specCode] = item.verdict;
  }

  const repoLibraryCount = loadRepoLibraryFilesForZip().length;

  const manifest = {
    manifest_version: '1.3.0',
    cohesive_root: true,
    ai_studio_import_ready: cohesionAudit.passed,
    factory_name: 'Autonomous AI Software Factory',
    project_id: project.id,
    project_name: project.projectName,
    project_name_ar: project.projectNameAr,
    export_version: project.currentVersion,
    tech_stack: project.techStack,
    database_type: project.databaseType,
    project_scale: project.projectScale,
    architecture_pattern: project.architecturePattern,
    ui_locales: project.enabledLocales ?? ['ar', 'en'],
    ui_themes: project.enabledThemes ?? ['Light', 'Dark', 'BlueTheme', 'HighContrast', 'Glassmorphism'],
    target_breakpoints: project.targetBreakpoints ?? ['PHONE_320', 'TABLET_768', 'DESKTOP_1280'],
    contract_lock_hash: project.contractLockHash,
    spec_annex_bundle: project.annexBundleVersion,
    spec_annex_lock_hash: project.specAnnexLockHash,
    annex_specs_verified:
      (project.specCompliance ?? []).length === REPOSITORY_SPECS.length &&
      (project.specCompliance ?? []).every((s) => s.verdict === 'PASS' || s.verdict === 'WARN'),
    spec_compliance: specComplianceMap,
    roles_generated: project.userRoles.map((r) => r.roleKey),
    services_included: project.enabledServices,
    reusable_modules_included: project.selectedRepoModules,
    repo_library_batches: 10,
    repo_library_files_count: repoLibraryCount,
    source_repo_version: project.derivationManifest?.sourceRepoVersion ?? MASTER_REPO_VERSION,
    workspace_path: project.derivationManifest?.workspacePath ?? `workspaces/${project.id}/`,
    master_repo_integrity: verifyMasterRepoAgainstHash(project.derivationManifest?.masterBundleSha256 ?? null).masterRepoIntegrity,
    role_dashboards_complete: project.dashboardCompleteness?.allPassed ?? false,
    role_dashboards_passed_count: project.dashboardCompleteness?.passedRoles ?? 0,
    role_dashboards_total_count: project.userRoles.length,
    cohesion_audit_passed: cohesionAudit.passed,
    cohesion_checks: cohesionAudit.checks,
    cohesion_repair_status: project.cohesionRepair?.status ?? 'NOT_NEEDED',
    cohesion_repair_cycles: project.cohesionRepair?.cyclesAttempted ?? 0,
    gap_analysis_count: (project.gapAnalysis ?? []).length,
    quality_gates: gateSummary,
    file_count: fileManifest.length + 1,
    files: fileManifest,
    generated_at: new Date().toISOString(),
  };

  zip.file('manifest.json', JSON.stringify(manifest, null, 2), {
    date: new Date('2026-12-20T00:00:00Z'),
  });

  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const zipSha256 = sha256Hex(buffer);

  return {
    buffer,
    filename,
    zipSha256,
    fileCount: fileManifest.length + 1,
    cohesionAudit,
    manifest: { ...manifest, zip_sha256: zipSha256 },
  };
}
