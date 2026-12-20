import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  CohesionAuditCheck,
  CohesionAuditReport,
  ProjectRecord,
} from '../src/types/factory.js';
import type { CohesivePackagedFile } from './cohesivePackager.js';
import { assembleCohesiveProjectFiles } from './cohesivePackager.js';

const REQUIRED_COHESIVE_FILES: ReadonlyArray<string> = [
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'index.html',
  '.env.example',
  'AI_STUDIO_IMPORT.md',
  'server.ts',
  'src/App.tsx',
  'src/main.tsx',
  'src/security/boot-router.ts',
  'src/layout/BootRouteGuard.tsx',
  'src/wiring/platform.wiring.ts',
  'backend/wiring/server.wiring.ts',
  'db/seeds/run-seeds.ts',
  'db/seeds/service_templates.json',
];

const MASTER_REPO_REF_REGEX = /(?:^|['"`/\s])(repo-library|template-library\/)/i;
const REAL_SECRET_REGEX = /(AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z]{20,}|BEGIN PRIVATE KEY)/;

function extractModuleSpecifiers(code: string): string[] {
  const withoutComments = code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  const results: string[] = [];
  const staticImportRe = /(?:import|export)\s+(?:[^'"\n]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const dynamicImportRe = /import\(\s*['"]([^'"]+)['"]\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = staticImportRe.exec(withoutComments)) !== null) {
    if (match[1]) results.push(match[1]);
  }
  while ((match = dynamicImportRe.exec(withoutComments)) !== null) {
    if (match[1]) results.push(match[1]);
  }
  return results;
}

function resolveLocalImport(
  importerRelPath: string,
  specifier: string,
  packagedPaths: ReadonlySet<string>,
): string | null {
  let targetBase: string;
  if (specifier.startsWith('@/')) {
    targetBase = `src/${specifier.slice(2)}`;
  } else if (specifier.startsWith('.')) {
    const dir = path.posix.dirname(importerRelPath);
    targetBase = path.posix.normalize(path.posix.join(dir, specifier));
  } else {
    return null;
  }

  const stripped = targetBase.replace(/\.(js|jsx)$/, '');
  const candidates = [
    targetBase,
    `${stripped}.ts`,
    `${stripped}.tsx`,
    `${stripped}/index.ts`,
    `${stripped}/index.tsx`,
  ];

  for (const cand of candidates) {
    if (packagedPaths.has(cand)) return cand;
  }
  return null;
}

function runTscVerification(files: ReadonlyArray<CohesivePackagedFile>): string[] {
  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cohesion-tsc-'));
  try {
    for (const file of files) {
      const abs = path.join(stageDir, file.path);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, file.content, 'utf8');
    }

    const hostNodeModules = path.resolve(process.cwd(), 'node_modules');
    const stageNodeModules = path.join(stageDir, 'node_modules');
    if (fs.existsSync(hostNodeModules) && !fs.existsSync(stageNodeModules)) {
      fs.symlinkSync(hostNodeModules, stageNodeModules, 'dir');
    }

    const tscBin = path.resolve(process.cwd(), 'node_modules', '.bin', 'tsc');
    const cmd = fs.existsSync(tscBin) ? tscBin : 'npx';
    const args = fs.existsSync(tscBin) ? ['--noEmit'] : ['tsc', '--noEmit'];

    execFileSync(cmd, args, {
      cwd: stageDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30_000,
    });
    return [];
  } catch (err) {
    const execErr = err as { stdout?: string; stderr?: string; message?: string };
    const output = `${execErr.stdout ?? ''}\n${execErr.stderr ?? ''}`.trim();
    const lines = output
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && /error TS\d+/i.test(l));
    return lines.length > 0 ? lines.slice(0, 20) : [execErr.message || 'TypeScript check failed.'];
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}

export function runZipCohesionAudit(
  project: ProjectRecord,
  preAssembledFiles?: ReadonlyArray<CohesivePackagedFile>,
): CohesionAuditReport {
  const files = preAssembledFiles ?? assembleCohesiveProjectFiles(project);
  const packagedPaths = new Set(files.map((f) => f.path));

  // 1. Required configs & environment readiness
  const missingRequiredConfigs = REQUIRED_COHESIVE_FILES.filter((req) => !packagedPaths.has(req));
  const envFile = files.find((f) => f.path === '.env.example');
  const realSecretHit = files.some(
    (f) =>
      f.path.endsWith('.env.example') || f.path.endsWith('.ts') || f.path.endsWith('.tsx')
        ? REAL_SECRET_REGEX.test(f.content)
        : false,
  );
  if (envFile && realSecretHit) {
    missingRequiredConfigs.push('REAL_SECRET_DETECTED_IN_BUNDLE');
  }

  // 2. Check package.json dependencies
  const pkgFile = files.find((f) => f.path === 'package.json');
  const declaredDeps = new Set<string>();
  if (pkgFile) {
    try {
      const parsed = JSON.parse(pkgFile.content) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      for (const name of Object.keys(parsed.dependencies ?? {})) declaredDeps.add(name);
      for (const name of Object.keys(parsed.devDependencies ?? {})) declaredDeps.add(name);
    } catch {
      missingRequiredConfigs.push('INVALID_PACKAGE_JSON');
    }
  }

  // 3. Zero leftover references to read-only Master Repository & import graph check
  const masterRepoLeftoverRefs: string[] = [];
  const missingImports: string[] = [];
  const edges = new Map<string, string[]>();

  for (const file of files) {
    const isCodeOrConfig =
      file.path.endsWith('.ts') ||
      file.path.endsWith('.tsx') ||
      file.path.endsWith('.js') ||
      file.path.endsWith('.jsx') ||
      file.path === 'package.json' ||
      file.path === 'tsconfig.json' ||
      file.path === 'vite.config.ts';

    if (isCodeOrConfig && MASTER_REPO_REF_REGEX.test(file.content)) {
      masterRepoLeftoverRefs.push(file.path);
    }

    if (!file.path.endsWith('.ts') && !file.path.endsWith('.tsx')) {
      continue;
    }

    const specs = extractModuleSpecifiers(file.content);
    const localDeps: string[] = [];
    for (const spec of specs) {
      if (spec.startsWith('node:')) continue;
      if (spec.startsWith('.') || spec.startsWith('@/')) {
        const resolved = resolveLocalImport(file.path, spec, packagedPaths);
        if (!resolved) {
          missingImports.push(`${file.path} -> ${spec}`);
        } else {
          localDeps.push(resolved);
        }
      } else {
        const pkgName = spec.startsWith('@')
          ? spec.split('/').slice(0, 2).join('/')
          : spec.split('/')[0];
        if (pkgName && !declaredDeps.has(pkgName)) {
          missingImports.push(`${file.path} -> missing package "${pkgName}"`);
        }
      }
    }
    edges.set(file.path, localDeps);
  }

  // 4. Circular dependency DFS check
  const visitState = new Map<string, number>();
  const circularDependencies: string[] = [];

  const dfs = (node: string, stack: string[]): void => {
    visitState.set(node, 1);
    for (const neighbor of edges.get(node) ?? []) {
      const st = visitState.get(neighbor) ?? 0;
      if (st === 1) {
        const idx = stack.indexOf(neighbor);
        const chain = (idx >= 0 ? stack.slice(idx) : stack).concat(neighbor).join(' -> ');
        circularDependencies.push(chain);
      } else if (st === 0) {
        dfs(neighbor, [...stack, neighbor]);
      }
    }
    visitState.set(node, 2);
  };

  for (const tsPath of edges.keys()) {
    if ((visitState.get(tsPath) ?? 0) === 0) {
      dfs(tsPath, [tsPath]);
    }
  }

  // 5. Boot Routing & Role-Aware Entry Redirect check
  const appFile = files.find((f) => f.path === 'src/App.tsx');
  const appContent = appFile?.content ?? '';
  const bootRoutingPassed =
    packagedPaths.has('src/security/boot-router.ts') &&
    packagedPaths.has('src/layout/BootRouteGuard.tsx') &&
    appContent.includes('BootRouteGuard') &&
    appContent.includes('public_view=1') &&
    appContent.includes('sanitizeReturnTo') &&
    appContent.includes('ForbiddenErrorPage') &&
    appContent.includes('hydrationStatus');

  // 6. Real TypeScript compiler build check across the staged cohesive root
  const typescriptErrors = runTscVerification(files);

  const checks: CohesionAuditCheck[] = [
    {
      code: 'COHESIVE_NO_MASTER_REFS',
      labelAr: 'خلو الحزمة من أي اعتماد متبقٍ على مخزن المصنع الخام',
      passed: masterRepoLeftoverRefs.length === 0,
      detail: masterRepoLeftoverRefs.length === 0 ? '0 مراجع متبقية' : `${masterRepoLeftoverRefs.length} ملفات`,
    },
    {
      code: 'COHESIVE_CLEAN_IMPORTS',
      labelAr: 'سلامة جميع الاستيرادات وعدم وجود ملفات مفقودة',
      passed: missingImports.length === 0,
      detail: missingImports.length === 0 ? `${edges.size} ملفات مفحوصة` : `${missingImports.length} استيرادات مفقودة`,
    },
    {
      code: 'COHESIVE_ZERO_CYCLES',
      labelAr: 'خلو شجرة التبعيات من الاعتماد الدائري',
      passed: circularDependencies.length === 0,
      detail: circularDependencies.length === 0 ? '0 دورات دائرية' : `${circularDependencies.length} دورات`,
    },
    {
      code: 'COHESIVE_ENV_AND_SEEDS',
      labelAr: 'اكتمال .env.example والبذور وAI_STUDIO_IMPORT.md والربط الموحّد',
      passed: missingRequiredConfigs.length === 0,
      detail: missingRequiredConfigs.length === 0 ? `${REQUIRED_COHESIVE_FILES.length}/${REQUIRED_COHESIVE_FILES.length}` : missingRequiredConfigs.join(', '),
    },
    {
      code: 'COHESIVE_BOOT_ROUTING',
      labelAr: 'توجيه الإقلاع العام للزوار وإعادة التوجيه للدور مع حماية 403 ومنع الحلقات',
      passed: bootRoutingPassed,
      detail: bootRoutingPassed ? 'BootRouteGuard + RBAC 403' : 'ناقص أو غير مربوط في src/App.tsx',
    },
    {
      code: 'COHESIVE_TSC_BUILD',
      labelAr: 'نجاح التحقق الصارم لترجمة TypeScript (tsc --noEmit)',
      passed: typescriptErrors.length === 0,
      detail: typescriptErrors.length === 0 ? '0 أخطاء ترجمة' : `${typescriptErrors.length} أخطاء`,
    },
  ];

  const passed = checks.every((c) => c.passed);

  return {
    passed,
    checkedAt: new Date().toISOString(),
    totalPackagedFiles: files.length,
    typescriptDiagnosticsCount: typescriptErrors.length,
    typescriptErrors,
    missingImports,
    circularDependencies,
    masterRepoLeftoverRefs,
    missingRequiredConfigs,
    checks,
  };
}
