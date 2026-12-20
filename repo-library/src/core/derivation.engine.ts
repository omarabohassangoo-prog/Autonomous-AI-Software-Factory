import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { EntityId, IsoDateString } from '../types/common.types.js';
import { AppError } from './errors.js';
import { nowIso } from './helper.js';

export type DerivationModuleStatus = 'CLONED_AS_IS' | 'CUSTOMIZED_IN_DERIVATION';

export interface DerivedModuleEntry {
  readonly path: string;
  readonly sourceSha256: string;
  readonly derivedSha256: string;
  readonly status: DerivationModuleStatus;
  readonly sizeBytes: number;
}

export interface GeneratedMissingModuleEntry {
  readonly path: string;
  readonly sha256: string;
  readonly sizeBytes: number;
  readonly reasonAr: string;
}

export interface MasterRepoSnapshot {
  readonly version: string;
  readonly rootPath: string;
  readonly fileCount: number;
  readonly bundleSha256: string;
  readonly fileHashes: Readonly<Record<string, string>>;
  readonly capturedAt: IsoDateString;
}

export interface DerivationManifest {
  readonly manifest_version: '1.0.0';
  readonly source_repo_version: string;
  readonly project_id: EntityId;
  readonly workspace_path: string;
  readonly cloned_modules: ReadonlyArray<DerivedModuleEntry>;
  readonly generated_missing_modules: ReadonlyArray<GeneratedMissingModuleEntry>;
  readonly checksums: {
    readonly master_bundle_sha256: string;
    readonly verified_post_derivation_sha256: string;
    readonly master_repo_integrity: boolean;
  };
  readonly created_at: IsoDateString;
  readonly updated_at: IsoDateString;
}

export interface IntegrityVerificationResult {
  readonly master_repo_integrity: boolean;
  readonly expected_sha256: string;
  readonly actual_sha256: string;
  readonly tampered_paths: ReadonlyArray<string>;
  readonly checked_at: IsoDateString;
}

export class RepositoryMutationForbiddenError extends AppError {
  constructor(attemptedPath: string, reason = 'Direct writes to the immutable Master Repository are forbidden.') {
    super({
      code: 'REPOSITORY_MUTATION_FORBIDDEN',
      statusCode: 403,
      message: `REPOSITORY_MUTATION_FORBIDDEN: ${reason} (path=${attemptedPath})`,
      messageAr: 'تم حظر الكتابة: مخزن المصنع الخام للقراءة فقط ولا يُسمح بتعديله مباشرة. يجب العمل داخل النسخة المشتقة للمشروع.',
      isOperational: true,
    });
    this.name = 'RepositoryMutationForbiddenError';
  }
}

function sha256Buffer(content: Buffer | string): string {
  return `sha256:${crypto.createHash('sha256').update(content).digest('hex')}`;
}

function normalizeRelative(rawPath: string): string {
  return rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
}

function walkFiles(dirPath: string, rootPath: string, out: string[]): void {
  if (!fs.existsSync(dirPath)) return;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, rootPath, out);
    } else if (entry.isFile()) {
      out.push(normalizeRelative(path.relative(rootPath, fullPath)));
    }
  }
}

/**
 * Hard write-protection guard.
 * Halts any agent task attempting to write into the immutable Master Repository
 * or anywhere outside the isolated project workspace directory.
 */
export function assertWritableInWorkspace(
  workspaceRoot: string,
  targetPath: string,
  masterRepoRoot: string,
): string {
  if (!targetPath || targetPath.includes('\0') || targetPath.includes('..')) {
    throw new RepositoryMutationForbiddenError(targetPath, 'Unsafe or traversal path rejected.');
  }

  const canonicalMaster = path.resolve(masterRepoRoot);
  const canonicalWorkspace = path.resolve(workspaceRoot);
  const resolvedTarget = path.resolve(canonicalWorkspace, normalizeRelative(targetPath));

  // Block any path overlapping the read-only Master Repository
  if (
    resolvedTarget === canonicalMaster ||
    resolvedTarget.startsWith(canonicalMaster + path.sep)
  ) {
    throw new RepositoryMutationForbiddenError(
      resolvedTarget,
      'Target path resolves inside the immutable Master Repository.',
    );
  }

  // Enforce strict containment inside workspaces/{project_id}/
  if (!resolvedTarget.startsWith(canonicalWorkspace + path.sep)) {
    throw new RepositoryMutationForbiddenError(
      resolvedTarget,
      'Target path escapes the isolated project workspace.',
    );
  }

  return resolvedTarget;
}

export function computeMasterRepoSnapshot(
  masterRepoRoot: string,
  masterRepoVersion: string,
): MasterRepoSnapshot {
  const canonicalRoot = path.resolve(masterRepoRoot);
  const relPaths: string[] = [];
  walkFiles(canonicalRoot, canonicalRoot, relPaths);
  relPaths.sort((a, b) => a.localeCompare(b));

  const fileHashes: Record<string, string> = {};
  const digestParts: string[] = [];
  for (const rel of relPaths) {
    const data = fs.readFileSync(path.join(canonicalRoot, rel));
    const hash = sha256Buffer(data);
    fileHashes[rel] = hash;
    digestParts.push(`${rel}:${hash}`);
  }

  const bundleSha256 = sha256Buffer(digestParts.join('|'));
  return {
    version: masterRepoVersion,
    rootPath: canonicalRoot,
    fileCount: relPaths.length,
    bundleSha256,
    fileHashes,
    capturedAt: nowIso(),
  };
}

export function verifyMasterRepoIntegrity(
  masterRepoRoot: string,
  expectedSnapshot: MasterRepoSnapshot,
): IntegrityVerificationResult {
  const current = computeMasterRepoSnapshot(masterRepoRoot, expectedSnapshot.version);
  const tamperedPaths: string[] = [];
  const allKeys = new Set<string>([
    ...Object.keys(expectedSnapshot.fileHashes),
    ...Object.keys(current.fileHashes),
  ]);

  for (const key of allKeys) {
    if (expectedSnapshot.fileHashes[key] !== current.fileHashes[key]) {
      tamperedPaths.push(key);
    }
  }

  return {
    master_repo_integrity:
      current.bundleSha256 === expectedSnapshot.bundleSha256 && tamperedPaths.length === 0,
    expected_sha256: expectedSnapshot.bundleSha256,
    actual_sha256: current.bundleSha256,
    tampered_paths: tamperedPaths,
    checked_at: nowIso(),
  };
}

export interface CreateDerivedWorkspaceOptions {
  readonly projectId: EntityId;
  readonly masterRepoRoot: string;
  readonly workspacesBaseDir: string;
  readonly masterRepoVersion: string;
  /** Folder prefixes relative to masterRepoRoot to clone (empty = clone all). */
  readonly selectedModulePrefixes: ReadonlyArray<string>;
}

/**
 * Copy-on-Derive workflow:
 * 1. Captures immutable SHA-256 snapshot of Master Repository.
 * 2. Clones selected modules into isolated workspaces/{projectId}/.
 * 3. Writes derivation-manifest.json strictly inside the derived workspace.
 */
export function createDerivedWorkspace(options: CreateDerivedWorkspaceOptions): {
  readonly workspaceRoot: string;
  readonly manifest: DerivationManifest;
  readonly snapshot: MasterRepoSnapshot;
} {
  const safeProjectId = options.projectId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeProjectId) {
    throw new RepositoryMutationForbiddenError(options.projectId, 'Invalid projectId for workspace.');
  }

  const canonicalMaster = path.resolve(options.masterRepoRoot);
  const canonicalBase = path.resolve(options.workspacesBaseDir);
  const workspaceRoot = path.resolve(canonicalBase, safeProjectId);

  if (workspaceRoot === canonicalMaster || workspaceRoot.startsWith(canonicalMaster + path.sep)) {
    throw new RepositoryMutationForbiddenError(
      workspaceRoot,
      'Derived workspace cannot reside inside Master Repository.',
    );
  }

  const snapshot = computeMasterRepoSnapshot(canonicalMaster, options.masterRepoVersion);
  fs.mkdirSync(workspaceRoot, { recursive: true });

  const normalizedPrefixes = options.selectedModulePrefixes.map((p) => normalizeRelative(p));
  const cloneAll = normalizedPrefixes.length === 0;
  const clonedModules: DerivedModuleEntry[] = [];

  for (const [relPath, sourceHash] of Object.entries(snapshot.fileHashes)) {
    const matches = cloneAll || normalizedPrefixes.some((prefix) => relPath.startsWith(prefix));
    if (!matches) continue;

    const sourceFile = path.join(canonicalMaster, relPath);
    const destFile = assertWritableInWorkspace(workspaceRoot, relPath, canonicalMaster);
    fs.mkdirSync(path.dirname(destFile), { recursive: true });
    const raw = fs.readFileSync(sourceFile);
    fs.writeFileSync(destFile, raw);

    clonedModules.push({
      path: relPath,
      sourceSha256: sourceHash,
      derivedSha256: sha256Buffer(raw),
      status: 'CLONED_AS_IS',
      sizeBytes: raw.byteLength,
    });
  }

  const postCheck = verifyMasterRepoIntegrity(canonicalMaster, snapshot);
  const now = nowIso();
  const manifest: DerivationManifest = {
    manifest_version: '1.0.0',
    source_repo_version: options.masterRepoVersion,
    project_id: safeProjectId,
    workspace_path: `workspaces/${safeProjectId}/`,
    cloned_modules: clonedModules,
    generated_missing_modules: [],
    checksums: {
      master_bundle_sha256: snapshot.bundleSha256,
      verified_post_derivation_sha256: postCheck.actual_sha256,
      master_repo_integrity: postCheck.master_repo_integrity,
    },
    created_at: now,
    updated_at: now,
  };

  const manifestDest = assertWritableInWorkspace(
    workspaceRoot,
    'derivation-manifest.json',
    canonicalMaster,
  );
  fs.writeFileSync(manifestDest, JSON.stringify(manifest, null, 2), 'utf8');

  return { workspaceRoot, manifest, snapshot };
}

export function writeDerivedFileSafely(params: {
  readonly workspaceRoot: string;
  readonly masterRepoRoot: string;
  readonly relativePath: string;
  readonly content: string;
  readonly reasonAr: string;
}): GeneratedMissingModuleEntry {
  const safeDest = assertWritableInWorkspace(
    params.workspaceRoot,
    params.relativePath,
    params.masterRepoRoot,
  );
  fs.mkdirSync(path.dirname(safeDest), { recursive: true });
  fs.writeFileSync(safeDest, params.content, 'utf8');
  return {
    path: normalizeRelative(params.relativePath),
    sha256: sha256Buffer(params.content),
    sizeBytes: Buffer.byteLength(params.content, 'utf8'),
    reasonAr: params.reasonAr,
  };
}
