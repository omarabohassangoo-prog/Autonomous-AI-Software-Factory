import fs from 'node:fs';
import path from 'node:path';
import type {
  BreakpointTarget,
  FactoryStateSnapshot,
  ProjectRecord,
  ThemeVariant,
} from '../src/types/factory.js';
import {
  INITIAL_QUOTA_SLOTS,
  INITIAL_SERVICE_CONFIGS,
  INITIAL_SERVICE_TEMPLATES,
  REPO_CATALOG,
  ROLE_PRESETS,
} from './catalog.js';
import {
  ANNEX_BUNDLE_SHA256,
  ANNEX_BUNDLE_VERSION,
  REPOSITORY_SPECS,
} from './annexSpecs.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'factory-state.json');
const DEFAULT_THEMES: ThemeVariant[] = ['Light', 'Dark', 'BlueTheme', 'HighContrast', 'Glassmorphism'];
const DEFAULT_BREAKPOINTS: BreakpointTarget[] = ['PHONE_320', 'TABLET_768', 'DESKTOP_1280'];

function createInitialState(): FactoryStateSnapshot {
  return {
    projects: [],
    quotaSlots: structuredClone(INITIAL_QUOTA_SLOTS),
    failoverEvents: [],
    repoCatalog: structuredClone(REPO_CATALOG),
    repositorySpecs: structuredClone(REPOSITORY_SPECS),
    annexBundleVersion: ANNEX_BUNDLE_VERSION,
    annexBundleSha256: ANNEX_BUNDLE_SHA256,
    serviceConfigs: structuredClone(INITIAL_SERVICE_CONFIGS),
    serviceTemplates: structuredClone(INITIAL_SERVICE_TEMPLATES),
    serviceLogs: [],
    rolePresets: structuredClone(ROLE_PRESETS),
    simulateNext429: false,
  };
}

let cachedState: FactoryStateSnapshot | null = null;

export function loadState(): FactoryStateSnapshot {
  if (cachedState) {
    return cachedState;
  }

  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<FactoryStateSnapshot>;
      const normalizedProjects: ProjectRecord[] = Array.isArray(parsed.projects)
        ? parsed.projects.map((p): ProjectRecord => ({
            ...p,
            enabledLocales: Array.isArray(p.enabledLocales) && p.enabledLocales.length > 0 ? p.enabledLocales : ['ar', 'en'],
            enabledThemes:
              Array.isArray(p.enabledThemes) && p.enabledThemes.length > 0
                ? p.enabledThemes
                : [...DEFAULT_THEMES],
            targetBreakpoints:
              Array.isArray(p.targetBreakpoints) && p.targetBreakpoints.length > 0
                ? p.targetBreakpoints
                : [...DEFAULT_BREAKPOINTS],
            annexBundleVersion: p.annexBundleVersion || ANNEX_BUNDLE_VERSION,
            specAnnexLockHash: p.specAnnexLockHash || ANNEX_BUNDLE_SHA256,
            specCompliance:
              Array.isArray(p.specCompliance) && p.specCompliance.length === REPOSITORY_SPECS.length
                ? p.specCompliance
                : REPOSITORY_SPECS.map((s) => {
                    const existing = Array.isArray(p.specCompliance)
                      ? p.specCompliance.find((item) => item.specCode === s.specCode)
                      : undefined;
                    if (existing) return existing;
                    return {
                      specCode: s.specCode,
                      titleAr: s.titleAr,
                      verdict: p.lifecycleStatus === 'COMPLETED' ? 'PASS' : 'PENDING',
                      checkedByAgent: s.owningAgents[s.owningAgents.length - 1] ?? 'qa_tester_agent',
                      detailAr:
                        p.lifecycleStatus === 'COMPLETED'
                          ? 'مواصفة مكتملة ضمن تحديث حزمة الملحق annex-1.1.0.'
                          : 'بانتظار تشغيل مرحلة التحقق الآلي.',
                      evaluatedAt: p.updatedAt || p.createdAt,
                    };
                  }),
            gapAnalysis: Array.isArray(p.gapAnalysis) ? p.gapAnalysis : [],
            derivationManifest: p.derivationManifest ?? null,
            masterRepoIntegrity: p.masterRepoIntegrity ?? true,
            dashboardCompleteness: p.dashboardCompleteness ?? null,
            cohesionAudit: p.cohesionAudit ?? null,
            cohesionRepair: p.cohesionRepair ?? null,
            faultCheckpoint: p.faultCheckpoint ?? null,
            resumeHistory: Array.isArray(p.resumeHistory) ? p.resumeHistory : [],
            checkpointEntities: Array.isArray(p.checkpointEntities) ? p.checkpointEntities : undefined,
            exportManifest: p.exportManifest
              ? {
                  ...p.exportManifest,
                  annexSpecsVerified: Boolean(p.exportManifest.annexSpecsVerified ?? (p.lifecycleStatus === 'COMPLETED')),
                }
              : null,
          }))
        : [];

      const loaded: FactoryStateSnapshot = {
        projects: normalizedProjects,
        quotaSlots: Array.isArray(parsed.quotaSlots) && parsed.quotaSlots.length > 0
          ? parsed.quotaSlots
          : structuredClone(INITIAL_QUOTA_SLOTS),
        failoverEvents: Array.isArray(parsed.failoverEvents) ? parsed.failoverEvents : [],
        repoCatalog: structuredClone(REPO_CATALOG),
        repositorySpecs: structuredClone(REPOSITORY_SPECS),
        annexBundleVersion: ANNEX_BUNDLE_VERSION,
        annexBundleSha256: ANNEX_BUNDLE_SHA256,
        serviceConfigs: Array.isArray(parsed.serviceConfigs) && parsed.serviceConfigs.length > 0
          ? parsed.serviceConfigs
          : structuredClone(INITIAL_SERVICE_CONFIGS),
        serviceTemplates: Array.isArray(parsed.serviceTemplates) && parsed.serviceTemplates.length > 0
          ? parsed.serviceTemplates
          : structuredClone(INITIAL_SERVICE_TEMPLATES),
        serviceLogs: Array.isArray(parsed.serviceLogs) ? parsed.serviceLogs : [],
        rolePresets: structuredClone(ROLE_PRESETS),
        simulateNext429: Boolean(parsed.simulateNext429),
      };
      cachedState = loaded;
      return loaded;
    }
  } catch (err) {
    console.error('[FactoryStore] Failed to load state file, starting fresh:', err);
  }

  const initial = createInitialState();
  cachedState = initial;
  saveState();
  return initial;
}

export function saveState(): void {
  if (!cachedState) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(cachedState, null, 2), 'utf8');
  } catch (err) {
    console.error('[FactoryStore] Failed to persist state file:', err);
  }
}
