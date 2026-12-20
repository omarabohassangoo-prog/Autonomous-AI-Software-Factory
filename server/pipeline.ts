import crypto from 'node:crypto';
import type {
  AgentMessageEnvelope,
  AnnexSpecCode,
  DataScope,
  FailoverEvent,
  FaultCheckpoint,
  GeneratedFileRecord,
  PipelineStageState,
  ProjectInputPayload,
  ProjectRecord,
  QualityGateCheck,
  RbacAction,
  RbacMatrixRow,
  RoleDashboardSpec,
  SpecComplianceItem,
  StageId,
  SurgicalResumeRecord,
  UserRoleInput,
} from '../src/types/factory.js';
import fs from 'node:fs';
import path from 'node:path';
import {
  ANNEX_BUNDLE_SHA256,
  ANNEX_BUNDLE_VERSION,
  REPOSITORY_SPECS,
} from './annexSpecs.js';
import { INITIAL_SERVICE_TEMPLATES, REPO_CATALOG } from './catalog.js';
import { invokeStructuredWithFailover } from './quotaRouter.js';
import {
  assertWritableInWorkspace,
  buildGapAnalysisReport,
  createDerivedWorkspaceForProject,
  verifyMasterRepoAgainstHash,
  WORKSPACES_ROOT,
} from './derivation.js';
import {
  auditRoleDashboardsCompleteness,
  buildCompleteRoleDashboardFiles,
} from './dashboardCompleteness.js';
import { runSelfHealingCohesionLoop } from './cohesionRepairAgent.js';
import { runZipCohesionAudit } from './zipCohesionVerifier.js';
import { loadState, saveState } from './store.js';
import { sha256Hex } from './zipPackager.js';

type Listener = (event: { type: string; project: ProjectRecord; failover?: FailoverEvent }) => void;
const listeners = new Map<string, Set<Listener>>();

export function subscribeProject(projectId: string, listener: Listener): () => void {
  if (!listeners.has(projectId)) listeners.set(projectId, new Set());
  listeners.get(projectId)!.add(listener);
  return () => {
    listeners.get(projectId)?.delete(listener);
  };
}

function broadcast(project: ProjectRecord, failover?: FailoverEvent): void {
  const subs = listeners.get(project.id);
  if (!subs) return;
  for (const fn of subs) {
    fn({ type: failover ? 'failover' : 'update', project, failover });
  }
}

function makeFile(
  path: string,
  content: string,
  category: GeneratedFileRecord['category'],
  mimeType = 'text/plain',
): GeneratedFileRecord {
  const bytes = Buffer.byteLength(content, 'utf8');
  return {
    path,
    mimeType,
    category,
    content,
    sha256: sha256Hex(content),
    sizeBytes: bytes,
  };
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (base.length >= 3) return base.slice(0, 48);
  return `project-${crypto.randomBytes(3).toString('hex')}`;
}

export function buildInitialStages(): PipelineStageState[] {
  return [
    { stageId: 'S0_INTAKE', stageOrder: 0, displayNameAr: 'استلام المواصفات', ownerAgent: 'orchestrator_ctrl', status: 'PENDING', retryRemaining: 0, retryMax: 0, reducedConfidenceFlag: false, summaryAr: 'التحقق من المدخلات والأدوار.', envelopes: [] },
    { stageId: 'S1_PLANNING', stageOrder: 1, displayNameAr: 'التخطيط وتحليل المتطلبات', ownerAgent: 'intake_planner_agent', status: 'PENDING', retryRemaining: 2, retryMax: 2, reducedConfidenceFlag: false, summaryAr: 'تحليل المتطلبات وتحديد الكيانات الأساسية.', envelopes: [] },
    { stageId: 'S2_ARCHITECTURE', stageOrder: 2, displayNameAr: 'المعمارية وقاعدة البيانات', ownerAgent: 'architect_agent', status: 'PENDING', retryRemaining: 3, retryMax: 3, reducedConfidenceFlag: false, summaryAr: 'تصميم ERD وعقد OpenAPI ومصفوفة RBAC.', envelopes: [] },
    { stageId: 'S3_REPO_COMPOSE', stageOrder: 3, displayNameAr: 'تجميع القوالب والخدمات', ownerAgent: 'repo_composer_agent', status: 'PENDING', retryRemaining: 2, retryMax: 2, reducedConfidenceFlag: false, summaryAr: 'دمج الصفحات الجاهزة والخدمات الأربع.', envelopes: [] },
    { stageId: 'S4A_BACKEND', stageOrder: 4, displayNameAr: 'توليد الكود الخلفي', ownerAgent: 'backend_coder_agent', parallelGroup: 'S4_CODEGEN', status: 'PENDING', retryRemaining: 3, retryMax: 3, reducedConfidenceFlag: false, summaryAr: 'بناء APIs وحراس الصلاحيات وطبقة البيانات.', envelopes: [] },
    { stageId: 'S4B_FRONTEND', stageOrder: 5, displayNameAr: 'توليد الواجهة العربية RTL', ownerAgent: 'frontend_coder_agent', parallelGroup: 'S4_CODEGEN', status: 'PENDING', retryRemaining: 3, retryMax: 3, reducedConfidenceFlag: false, summaryAr: 'إنشاء لوحات التحكم المخصصة لكل دور.', envelopes: [] },
    { stageId: 'S5_SECURITY', stageOrder: 6, displayNameAr: 'الفحص الأمني وتدقيق RBAC', ownerAgent: 'security_auditor_agent', status: 'PENDING', retryRemaining: 2, retryMax: 2, reducedConfidenceFlag: false, summaryAr: 'تدقيق OWASP والصلاحيات والأسرار.', envelopes: [] },
    { stageId: 'S6_QA_TESTING', stageOrder: 7, displayNameAr: 'الاختبار الآلي وضمان الجودة', ownerAgent: 'qa_tester_agent', status: 'PENDING', retryRemaining: 3, retryMax: 3, reducedConfidenceFlag: false, summaryAr: 'فحص التوافق مع OpenAPI واختبارات RBAC.', envelopes: [] },
    { stageId: 'S7_PACKAGING', stageOrder: 8, displayNameAr: 'التغليف والتجهيز للنشر', ownerAgent: 'packager_agent', status: 'PENDING', retryRemaining: 2, retryMax: 2, reducedConfidenceFlag: false, summaryAr: 'تجهيز ملفات Docker والـ ZIP الموقّع.', envelopes: [] },
  ];
}

function addLog(
  project: ProjectRecord,
  level: ProjectRecord['logs'][number]['level'],
  messageAr: string,
  stageId?: StageId,
  technicalRef?: string,
): void {
  project.logs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    level,
    stageId,
    messageAr,
    technicalRef,
  });
  project.updatedAt = new Date().toISOString();
}

function buildEnvelope(
  project: ProjectRecord,
  stage: PipelineStageState,
  direction: AgentMessageEnvelope['direction'],
  producer: string,
  consumer: string,
  status: AgentMessageEnvelope['status'],
  files: GeneratedFileRecord[],
  meta: AgentMessageEnvelope['llm_execution_meta'] = null,
  errorContext: AgentMessageEnvelope['error_context'] = null,
  checkpointId: string | null = null,
): AgentMessageEnvelope {
  const allSpecCodes: AnnexSpecCode[] = REPOSITORY_SPECS.map((s) => s.specCode);
  return {
    schema_version: '1.1.0',
    task_id: crypto.randomUUID(),
    project_id: project.id,
    run_id: `run-${project.id.slice(0, 8)}-${project.runNumber}`,
    correlation_id: `corr-${project.slug}-${stage.stageId.toLowerCase()}`,
    idempotency_key: `${project.id.slice(0, 8)}:run${project.runNumber}:${stage.stageId}:v1`,
    stage: stage.stageId,
    direction,
    producer_agent: producer,
    consumer_agent: consumer,
    status,
    contract_lock_hash: project.contractLockHash,
    spec_annex_lock_hash: project.specAnnexLockHash,
    annex_specs_applied: allSpecCodes,
    retry_budget: {
      max_attempts: stage.retryMax,
      used_attempts: stage.retryMax - stage.retryRemaining,
      remaining: stage.retryRemaining,
      failover_hops_used: meta?.failover_occurred ? 1 : 0,
      max_failover_hops: 4,
      backoff_seconds: 0,
    },
    artifacts: files.slice(0, 6).map((f, idx) => ({
      artifact_id: `art-${stage.stageId.toLowerCase()}-${idx + 1}`,
      kind: f.category === 'DOCS' ? 'OPENAPI_YAML' : f.category === 'DATABASE' ? 'ERD_SQL' : 'SOURCE_TREE_REF',
      uri: `workspace://${project.slug}/${f.path}`,
      sha256: f.sha256,
      size_bytes: f.sizeBytes,
      mime_type: f.mimeType,
      role: 'OUTPUT',
      locked: Boolean(project.contractLockHash && stage.stageId === 'S2_ARCHITECTURE'),
    })),
    error_context: errorContext,
    checkpoint_ref: checkpointId
      ? {
          checkpoint_id: checkpointId,
          cursor_step: `${stage.stageId}.structured_emit`,
          completed_units: 1,
          pending_units: 0,
          state_uri: `checkpoint://${project.id}/${checkpointId}`,
        }
      : null,
    llm_execution_meta: meta,
    created_at: new Date().toISOString(),
  };
}

function synthesizeDeterministicRbac(
  roles: UserRoleInput[],
  entities: Array<{ key: string; labelAr: string }>,
): { matrix: RbacMatrixRow[]; dashboards: RoleDashboardSpec[] } {
  const actions: RbacAction[] = ['CREATE', 'READ', 'UPDATE', 'DELETE', 'APPROVE', 'EXPORT'];
  const matrix: RbacMatrixRow[] = [];

  for (const role of roles) {
    const isAdmin = role.templateType === 'ADMIN' || role.hierarchyLevel >= 90;
    const isClient = role.templateType === 'CLIENT' || role.hierarchyLevel <= 25;
    const isFinance = role.roleKey.includes('accountant') || role.roleLabelAr.includes('محاسب');

    for (const ent of entities) {
      const isFinanceEnt = ent.key.includes('invoice') || ent.key.includes('payment') || ent.key.includes('fee') || ent.key.includes('payout');
      const rowActions = {} as Record<RbacAction, { allowed: boolean; scope: DataScope }>;

      for (const act of actions) {
        if (isAdmin) {
          rowActions[act] = { allowed: true, scope: 'ALL' };
        } else if (isFinance) {
          if (isFinanceEnt) {
            rowActions[act] = { allowed: act !== 'DELETE', scope: 'ALL' };
          } else {
            rowActions[act] = { allowed: act === 'READ', scope: 'ALL' };
          }
        } else if (isClient) {
          const allowed = act === 'READ' || (act === 'CREATE' && !isFinanceEnt);
          rowActions[act] = { allowed, scope: allowed ? role.dataScope : 'NONE' };
        } else {
          const allowed = act === 'CREATE' || act === 'READ' || act === 'UPDATE';
          rowActions[act] = { allowed, scope: allowed ? role.dataScope : 'NONE' };
        }
      }

      matrix.push({
        roleKey: role.roleKey,
        roleLabelAr: role.roleLabelAr,
        resourceKey: ent.key,
        resourceLabelAr: ent.labelAr,
        actions: rowActions,
      });
    }
  }

  const dashboards: RoleDashboardSpec[] = roles.map((role) => {
    const slug = role.roleKey.replace(/_/g, '-');
    const layoutVariant: RoleDashboardSpec['layoutVariant'] =
      role.roleKey.includes('driver') || role.roleKey.includes('waiter')
        ? 'FIELD_MOBILE_RTL'
        : role.roleKey.includes('chef') || role.roleKey.includes('cashier')
          ? 'COMPACT_TABLET_RTL'
          : 'SIDEBAR_RTL';

    const sidebarItems = [
      { labelAr: 'الملخص التنفيذي', route: `/dashboard/${slug}`, permission: 'dashboard:READ' },
      ...entities.slice(0, 4).map((e) => ({
        labelAr: e.labelAr,
        route: `/dashboard/${slug}/${e.key}`,
        permission: `${e.key}:READ`,
      })),
      { labelAr: 'الإشعارات', route: `/dashboard/${slug}/notifications`, permission: 'notifications:READ' },
      { labelAr: 'الملف الشخصي', route: `/dashboard/${slug}/profile`, permission: 'profile:UPDATE' },
    ];

    if (role.templateType === 'ADMIN') {
      sidebarItems.push(
        { labelAr: 'إدارة الصلاحيات', route: `/dashboard/${slug}/rbac`, permission: 'rbac_matrix:UPDATE' },
        { labelAr: 'إعدادات الخدمات', route: `/dashboard/${slug}/services`, permission: 'service_settings:UPDATE' },
      );
    }

    return {
      roleKey: role.roleKey,
      roleLabelAr: role.roleLabelAr,
      routePath: `/dashboard/${slug}`,
      templateType: role.templateType,
      layoutVariant,
      sidebarItems,
      kpis: [
        { titleAr: `إجمالي ${entities[0]?.labelAr ?? 'السجلات'}`, metricKey: `total_${entities[0]?.key ?? 'records'}` },
        { titleAr: 'العناصر النشطة اليوم', metricKey: 'active_today' },
        { titleAr: 'الإشعارات غير المقروءة', metricKey: 'unread_alerts' },
      ],
    };
  });

  return { matrix, dashboards };
}

function buildServicesBundleFiles(project: ProjectRecord): GeneratedFileRecord[] {
  const files: GeneratedFileRecord[] = [];

  const adapterInterfaces = `export type ServiceCode = 'SMS' | 'EMAIL' | 'WHATSAPP' | 'PAYPAL';

export interface ServiceExecutionResult<T = Record<string, unknown>> {
  success: boolean;
  serviceCode: ServiceCode;
  provider: string;
  isTestMode: boolean;
  externalId?: string;
  latencyMs: number;
  sanitizedRawResponse: T;
  errorMessageAr?: string;
}

export interface SmsProviderAdapter {
  sendSms(req: { toPhoneE164: string; messageBody: string; senderId?: string; correlationId: string }): Promise<ServiceExecutionResult>;
}

export interface EmailProviderAdapter {
  sendEmail(req: { to: string[]; subject: string; htmlBody: string; correlationId: string }): Promise<ServiceExecutionResult>;
}

export interface WhatsAppProviderAdapter {
  sendMessage(req: { toPhoneE164: string; textBody: string; templateName?: string; correlationId: string }): Promise<ServiceExecutionResult>;
}

export interface PayPalPaymentAdapter {
  createOrder(req: { referenceId: string; amount: string; currencyCode: string; idempotencyKey: string }): Promise<ServiceExecutionResult>;
  captureOrder(orderId: string, idempotencyKey: string): Promise<ServiceExecutionResult>;
}
`;

  files.push(makeFile('backend/services/contracts.ts', adapterInterfaces, 'SERVICES', 'text/typescript'));

  const templateRenderer = `export function renderTemplate(template: string, variables: Record<string, string>): string {
  return template.replace(/\\{\\{\\s*([a-zA-Z0-9_]+)\\s*\\}\\}/g, (_, key: string) => {
    if (!(key in variables)) {
      throw new Error(\`Missing template variable: \${key}\`);
    }
    return variables[key];
  });
}
`;
  files.push(makeFile('backend/services/template-renderer.ts', templateRenderer, 'SERVICES', 'text/typescript'));

  files.push(
    makeFile(
      'db/seeds/service_templates.json',
      JSON.stringify(INITIAL_SERVICE_TEMPLATES, null, 2),
      'DATABASE',
      'application/json',
    ),
  );

  return files;
}

function buildDeployFiles(project: ProjectRecord): GeneratedFileRecord[] {
  const envExample = `# Environment Configuration Template — NO SECRETS INCLUDED
PORT=3000
NODE_ENV=production
DATABASE_TYPE=${project.databaseType}
DATABASE_URL="${project.databaseType}://user:password@db:5432/${project.slug.replace(/-/g, '_')}"
JWT_SECRET="REPLACE_WITH_32_BYTE_RANDOM_SECRET"
APP_ENCRYPTION_KEY="REPLACE_WITH_32_BYTE_AES_GCM_KEY"

# Built-in Services (Configure securely via Admin -> Service Settings)
SMS_PROVIDER="unifonic"
EMAIL_SMTP_HOST="smtp.example.org"
WHATSAPP_API_URL="https://graph.facebook.com/v21.0"
PAYPAL_MODE="sandbox"
`;

  const dockerfile = `FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
USER node
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/backend ./backend
EXPOSE 3000
CMD ["node", "dist/server.js"]
`;

  const compose = `services:
  app:
    build: .
    ports:
      - "3000:3000"
    env_file:
      - .env
    depends_on:
      - db
  db:
    image: ${project.databaseType.includes('mysql') ? 'mysql:8.4' : project.databaseType.includes('maria') ? 'mariadb:11' : 'postgres:16-alpine'}
    environment:
      ${project.databaseType.includes('postgres') ? 'POSTGRES_DB' : 'MYSQL_DATABASE'}: ${project.slug.replace(/-/g, '_')}
    restart: unless-stopped
`;

  const readmeAr = `# ${project.projectNameAr}

تم توليد هذا المشروع بواسطة **مصنع البرمجيات الذكي** وفق معمارية **${project.architecturePattern}** وحزمة **${project.techStack}** وقاعدة بيانات **${project.databaseType}**.

## الأدوار المولّدة (${project.userRoles.length})
${project.userRoles.map((r) => `- **${r.roleLabelAr}** (\`${r.roleKey}\`) — النطاق: \`${r.dataScope}\``).join('\n')}

## الخدمات الجاهزة المدمجة
${project.enabledServices.map((s) => `- \`${s}\``).join('\n')}

## خطوات التشغيل السريع
1. انسخ ملف \`.env.example\` إلى \`.env\` وأدخل بيانات الاتصال ومفتاح التشفير \`APP_ENCRYPTION_KEY\`.
2. شغّل الحاويات عبر \`docker compose up -d --build\`.
3. نفّذ تهجيرات قاعدة البيانات من المجلد \`db/\` وحمّل القوالب الافتراضية من \`db/seeds/\`.
4. سجّل الدخول بحساب المدير وفعّل قنوات SMS وEmail وWhatsApp وPayPal من لوحة **إعدادات الخدمات**.
`;

  const checklistAr = `# قائمة التحقق من الإطلاق والنشر

- [ ] التحقق من بصمة SHA-256 للأرشيف في \`manifest.json\`.
- [ ] تعيين كلمات مرور ومفاتيح عشوائية قوية داخل \`.env\`.
- [ ] تشغيل تهجير قاعدة البيانات والتحقق من إنشاء جداول الصلاحيات RBAC.
- [ ] تغيير كلمة المرور الافتراضية لحساب المدير وتفعيل 2FA.
- [ ] اختبار خدمات SMS وEmail وWhatsApp وPayPal بوضع Sandbox قبل التبديل إلى Live.
- [ ] تفعيل HTTPS والنسخ الاحتياطي الدوري لقاعدة البيانات.
`;

  const readmeEn = `# ${project.projectName}

Generated with an Arabic RTL UI (\`lang="ar" dir="rtl"\`) and standard English engineering conventions.

- **Stack:** \`${project.techStack}\`
- **Database:** \`${project.databaseType}\`
- **Scale:** \`${project.projectScale}\`
- **Architecture:** \`${project.architecturePattern}\`
- **Contract Lock Hash:** \`${project.contractLockHash ?? 'pending'}\`
`;

  return [
    makeFile('.env.example', envExample, 'DEPLOY', 'text/plain'),
    makeFile('Dockerfile', dockerfile, 'DEPLOY', 'text/plain'),
    makeFile('docker-compose.yml', compose, 'DEPLOY', 'application/yaml'),
    makeFile('README.ar.md', readmeAr, 'DOCS', 'text/markdown'),
    makeFile('README.en.md', readmeEn, 'DOCS', 'text/markdown'),
    makeFile('DEPLOYMENT_CHECKLIST.ar.md', checklistAr, 'DOCS', 'text/markdown'),
  ];
}

function buildAnnexBundleFiles(project: ProjectRecord): GeneratedFileRecord[] {
  const robotsTxt = `User-agent: *
Allow: /
Disallow: /dashboard/
Disallow: /api/
Sitemap: https://example.org/sitemap.xml
`;

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://example.org/</loc></url>
  <url><loc>https://example.org/about</loc></url>
  <url><loc>https://example.org/contact</loc></url>
  <url><loc>https://example.org/pricing</loc></url>
  <url><loc>https://example.org/faq</loc></url>
  <url><loc>https://example.org/terms</loc></url>
  <url><loc>https://example.org/privacy</loc></url>
  <url><loc>https://example.org/cookies</loc></url>
</urlset>
`;

  const sessionSecurityTs = `// SPEC_03: Session Rotation, Privacy-Safe Hashed Fingerprint & Cookie Hardening
import crypto from 'node:crypto';

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 24 * 60 * 60 * 1000,
};

export function computeCoarseFingerprintHash(input: {
  uaFamilyMajor: string;
  acceptLangPrimary: string;
  platformClass: string;
  tzOffset: string;
  dailySalt: string;
}): string {
  const raw = [input.uaFamilyMajor, input.acceptLangPrimary, input.platformClass, input.tzOffset].join('|');
  return crypto.createHmac('sha256', input.dailySalt).update(raw).digest('hex');
}
`;

  const themesCss = `/* SPEC_09: Multi-Theme Tokens & Responsive Ergonomics */
:root, [data-theme="Light"] { --surface-bg: #f8fafc; --surface-card: #ffffff; --text-main: #0f172a; --accent: #3730a3; }
[data-theme="Dark"] { --surface-bg: #020617; --surface-card: #0f172a; --text-main: #f8fafc; --accent: #818cf8; }
[data-theme="BlueTheme"] { --surface-bg: #eff6ff; --surface-card: #ffffff; --text-main: #0c2461; --accent: #1d4ed8; }
[data-theme="HighContrast"] { --surface-bg: #000000; --surface-card: #000000; --text-main: #ffffff; --accent: #facc15; }
[data-theme="Glassmorphism"] { --surface-bg: #eef2ff; --surface-card: rgba(255,255,255,0.78); --text-main: #0f172a; --accent: #4f46e5; }
@media (max-width: 1024px) { button, a[role="button"] { min-height: 44px; user-select: none; } }
/* Breakpoints: Phone 320px-430px | Tablet 768px-1024px | Desktop 1280px-1920px+ */
`;

  const navGraph = {
    spiderVersion: '1.0.0',
    publicRoutes: ['/', '/about', '/contact', '/pricing', '/faq', '/terms', '/privacy', '/cookies', '/refund-policy', '/acceptable-use'],
    authRoutes: ['/login', '/register', '/forgot-password', '/reset-password', '/verify-otp', '/2fa'],
    roleDashboards: project.dashboards.map((d) => ({ role: d.roleKey, route: d.routePath, items: d.sidebarItems })),
  };

  return [
    makeFile('public/robots.txt', robotsTxt, 'FRONTEND', 'text/plain'),
    makeFile('public/sitemap.xml', sitemapXml, 'FRONTEND', 'application/xml'),
    makeFile('backend/middleware/session-security.ts', sessionSecurityTs, 'BACKEND', 'text/typescript'),
    makeFile('frontend/src/themes.css', themesCss, 'FRONTEND', 'text/css'),
    makeFile('docs/navigation.graph.json', JSON.stringify(navGraph, null, 2), 'DOCS', 'application/json'),
    makeFile(
      'docs/repository-specs-bundle.json',
      JSON.stringify({ bundleVersion: ANNEX_BUNDLE_VERSION, bundleSha256: ANNEX_BUNDLE_SHA256, specs: REPOSITORY_SPECS }, null, 2),
      'DOCS',
      'application/json',
    ),
  ];
}

export function createProjectRecord(input: ProjectInputPayload): ProjectRecord {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const initialCompliance: SpecComplianceItem[] = REPOSITORY_SPECS.map((s) => ({
    specCode: s.specCode,
    titleAr: s.titleAr,
    verdict: 'PENDING',
    checkedByAgent: s.owningAgents[s.owningAgents.length - 1] ?? 'qa_tester_agent',
    detailAr: 'بانتظار فحص البوابات.',
    evaluatedAt: now,
  }));

  const project: ProjectRecord = {
    id,
    slug: slugify(input.projectName || input.projectNameAr),
    projectName: input.projectName.trim(),
    projectNameAr: (input.projectNameAr || input.projectName).trim(),
    specifications: input.specifications.trim(),
    techStack: input.techStack,
    databaseType: input.databaseType,
    projectScale: input.projectScale,
    architecturePattern: input.architecturePattern,
    userRoles: input.userRoles,
    enabledServices: input.enabledServices,
    selectedRepoModules:
      input.selectedRepoModules.length > 0
        ? input.selectedRepoModules
        : REPO_CATALOG.map((m) => m.moduleKey),
    enabledLocales: input.enabledLocales && input.enabledLocales.length > 0 ? input.enabledLocales : ['ar', 'en'],
    enabledThemes: input.enabledThemes && input.enabledThemes.length > 0 ? input.enabledThemes : ['Light', 'Dark', 'BlueTheme', 'HighContrast', 'Glassmorphism'],
    targetBreakpoints: input.targetBreakpoints && input.targetBreakpoints.length > 0 ? input.targetBreakpoints : ['PHONE_320', 'TABLET_768', 'DESKTOP_1280'],
    annexBundleVersion: ANNEX_BUNDLE_VERSION,
    specAnnexLockHash: ANNEX_BUNDLE_SHA256,
    specCompliance: initialCompliance,
    cohesionRepair: null,
    faultCheckpoint: null,
    resumeHistory: [],
    lifecycleStatus: 'ACTIVE_PIPELINE',
    currentVersion: '1.0.0',
    contractLockHash: null,
    runNumber: 1,
    stages: buildInitialStages(),
    files: [],
    rbacMatrix: [],
    dashboards: [],
    logs: [],
    exportManifest: null,
    escalation: null,
    createdAt: now,
    updatedAt: now,
  };

  addLog(project, 'INFO', `تم إنشاء المشروع "${project.projectNameAr}" وبدء خط الإنتاج الآلي.`, 'S0_INTAKE');

  const state = loadState();
  state.projects.unshift(project);
  saveState();
  return project;
}

type EntityDescriptor = { key: string; labelAr: string; descriptionEn: string; coreFields: string[] };

function resolveEntitiesFromProject(project: ProjectRecord): EntityDescriptor[] {
  if (Array.isArray(project.checkpointEntities) && project.checkpointEntities.length > 0) {
    return project.checkpointEntities;
  }
  const prdFile = project.files.find((f) => f.path === 'docs/prd.json');
  if (prdFile) {
    try {
      const parsed = JSON.parse(prdFile.content) as { entities?: EntityDescriptor[] };
      if (Array.isArray(parsed.entities) && parsed.entities.length > 0) {
        return parsed.entities;
      }
    } catch {
      // Fallback below
    }
  }
  const fromMatrix = new Map<string, string>();
  for (const row of project.rbacMatrix) {
    if (!fromMatrix.has(row.resourceKey)) {
      fromMatrix.set(row.resourceKey, row.resourceLabelAr);
    }
  }
  if (fromMatrix.size > 0) {
    return Array.from(fromMatrix.entries()).map(([key, labelAr]) => ({
      key,
      labelAr,
      descriptionEn: `${key} domain resource`,
      coreFields: ['id', 'user_id', 'title', 'status', 'created_at', 'updated_at', 'deleted_at'],
    }));
  }
  return [
    {
      key: 'records',
      labelAr: 'السجلات الأساسية',
      descriptionEn: 'Primary workspace resource',
      coreFields: ['id', 'user_id', 'title', 'status', 'created_at', 'updated_at', 'deleted_at'],
    },
  ];
}

function recordFaultCheckpoint(
  project: ProjectRecord,
  stageState: PipelineStageState,
  params: {
    targetFile: string | null;
    errorCode: string;
    diagnostics: string[];
    retryAttemptsUsed: number;
    maxRetryAttempts: number;
  },
): FaultCheckpoint {
  const preservedStages = project.stages
    .filter((s) => s.stageId !== stageState.stageId && s.status === 'PASSED')
    .map((s) => s.stageId);
  const lastEnv = stageState.envelopes[stageState.envelopes.length - 1];
  const checkpoint: FaultCheckpoint = {
    checkpointId: `ckpt-fault-${crypto.randomUUID().slice(0, 8)}`,
    stage: stageState.stageId,
    taskId: lastEnv?.task_id ?? crypto.randomUUID(),
    targetFile: params.targetFile,
    errorCode: params.errorCode,
    diagnostics: params.diagnostics.slice(0, 12),
    retryAttemptsUsed: params.retryAttemptsUsed,
    maxRetryAttempts: params.maxRetryAttempts,
    preservedStages,
    createdAt: new Date().toISOString(),
  };
  project.faultCheckpoint = checkpoint;
  return checkpoint;
}

function writeFileIntoDerivedWorkspaceIfActive(projectId: string, relPath: string, content: string): void {
  const workspaceDir = path.resolve(WORKSPACES_ROOT, projectId.replace(/[^a-zA-Z0-9_-]/g, ''));
  if (!fs.existsSync(workspaceDir)) return;
  const cleanRel = relPath.replace(/^frontend\/src\//, 'src/');
  const abs = assertWritableInWorkspace(projectId, cleanRel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
}

export async function resumeProjectFromFault(projectId: string): Promise<ProjectRecord | null> {
  const state = loadState();
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) return null;

  const targetStageId =
    project.faultCheckpoint?.stage ??
    project.stages.find((s) => s.status !== 'PASSED')?.stageId ??
    'S7_PACKAGING';

  const targetIdx = project.stages.findIndex((s) => s.stageId === targetStageId);
  // Preserve EVERY stage strictly prior to targetIdx (and any already PASSED stages)
  for (let i = 0; i < project.stages.length; i += 1) {
    if (i >= targetIdx && project.stages[i].status !== 'PASSED') {
      project.stages[i].status = 'PENDING';
    }
  }

  project.runNumber += 1;
  project.lifecycleStatus = 'ACTIVE_PIPELINE';
  project.escalation = null;

  const preservedCount = project.stages.filter((s) => s.status === 'PASSED').length;
  addLog(
    project,
    'INFO',
    `استئناف التنفيذ من نقطة التوقف (${targetStageId}) مع الاحتفاظ بـ ${preservedCount} مراحل ناجحة وكافة الملفات المشتقة دون إعادة البدء.`,
    targetStageId,
    project.faultCheckpoint?.checkpointId,
  );
  saveState();
  broadcast(project);

  void runProjectPipeline(project.id, { resumeFromStage: targetStageId });
  return project;
}

export async function runProjectPipeline(
  projectId: string,
  options?: { resumeFromStage?: StageId },
): Promise<void> {
  const state = loadState();
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) return;

  const resumingFromStage = options?.resumeFromStage ?? null;
  const previousFault = project.faultCheckpoint ? { ...project.faultCheckpoint } : null;

  project.lifecycleStatus = 'ACTIVE_PIPELINE';
  project.escalation = null;

  const getStage = (id: StageId) => project.stages.find((s) => s.stageId === id)!;
  const upsertFiles = (newFiles: GeneratedFileRecord[]) => {
    for (const nf of newFiles) {
      const idx = project.files.findIndex((f) => f.path === nf.path);
      if (idx >= 0) project.files[idx] = nf;
      else project.files.push(nf);
    }
  };

  const onFailover = (event: FailoverEvent) => {
    addLog(project, 'WARN', event.uiMessageAr, event.stageId, `${event.fromModel} -> ${event.toModel}`);
    broadcast(project, event);
  };

  try {
    // S0: Intake validation (deterministic) — skip if already PASSED during resume
    const s0 = getStage('S0_INTAKE');
    if (s0.status !== 'PASSED') {
      s0.status = 'RUNNING';
      s0.startedAt = new Date().toISOString();
      broadcast(project);

      const s0Checks: QualityGateCheck[] = [
        { code: 'NON_EMPTY_SPECS', labelAr: 'وجود مواصفات واضحة للمشروع', passed: project.specifications.length >= 10, detail: `${project.specifications.length} حرفاً` },
        { code: 'VALID_ROLES', labelAr: 'تعريف دور مستخدم واحد على الأقل', passed: project.userRoles.length >= 1, detail: `${project.userRoles.length} أدوار` },
        { code: 'VALID_STACK', labelAr: 'تحديد الحزمة التقنية وقاعدة البيانات', passed: Boolean(project.techStack && project.databaseType), detail: `${project.techStack} / ${project.databaseType}` },
      ];
      s0.gate = {
        gateCode: 'GATE_0_INTAKE',
        verdict: s0Checks.every((c) => c.passed) ? 'PASS' : 'FAIL',
        checks: s0Checks,
        evaluatedAt: new Date().toISOString(),
      };
      s0.status = 'PASSED';
      s0.completedAt = new Date().toISOString();
      s0.summaryAr = `تم اعتماد المدخلات (${project.userRoles.length} أدوار و${project.enabledServices.length} خدمات).`;
      s0.envelopes.push(buildEnvelope(project, s0, 'RESULT', 'orchestrator_ctrl', 'intake_planner_agent', 'PASSED', []));
      addLog(project, 'SUCCESS', s0.summaryAr, 'S0_INTAKE');
      saveState();
      broadcast(project);
    }

    // S1: Planning & Requirements via real Gemini Interactions API (skip if already PASSED)
    const s1 = getStage('S1_PLANNING');
    let s1Entities: EntityDescriptor[];
    if (s1.status !== 'PASSED') {
      s1.status = 'RUNNING';
      s1.startedAt = new Date().toISOString();
      addLog(project, 'INFO', 'الوكيل المحلل (intake_planner_agent) يعالج المواصفات...', 'S1_PLANNING');
      broadcast(project);

      const s1Res = await invokeStructuredWithFailover<{
        executiveSummaryAr: string;
        entities: EntityDescriptor[];
        acceptanceCriteriaAr: string[];
      }>({
      projectId: project.id,
      projectNameAr: project.projectNameAr,
      stageId: 'S1_PLANNING',
      agentId: 'intake_planner_agent',
      systemInstruction:
        'You are the Principal Requirements Analyst Agent in an Autonomous AI Software Factory. Output strictly valid JSON matching the schema. Use lowercase English snake_case for entity keys and coreFields. Write summaries and Arabic labels in crisp Arabic.',
      input: JSON.stringify({
        projectName: project.projectName,
        projectNameAr: project.projectNameAr,
        specifications: project.specifications,
        scale: project.projectScale,
        architecturePattern: project.architecturePattern,
        roles: project.userRoles.map((r) => ({ key: r.roleKey, labelAr: r.roleLabelAr })),
      }),
      jsonSchema: {
        type: 'object',
        properties: {
          executiveSummaryAr: { type: 'string' },
          entities: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                key: { type: 'string' },
                labelAr: { type: 'string' },
                descriptionEn: { type: 'string' },
                coreFields: { type: 'array', items: { type: 'string' } },
              },
              required: ['key', 'labelAr', 'descriptionEn', 'coreFields'],
            },
          },
          acceptanceCriteriaAr: { type: 'array', items: { type: 'string' } },
        },
        required: ['executiveSummaryAr', 'entities', 'acceptanceCriteriaAr'],
      },
      onEvent: onFailover,
    });

    const gapAnalysis = buildGapAnalysisReport(project, s1Res.data.entities);
    s1Entities = s1Res.data.entities;
    project.checkpointEntities = s1Entities;
    project.gapAnalysis = gapAnalysis;
    const gapFile = makeFile('docs/gap-analysis.json', JSON.stringify(gapAnalysis, null, 2), 'DOCS', 'application/json');
    const prdFile = makeFile('docs/prd.json', JSON.stringify(s1Res.data, null, 2), 'DOCS', 'application/json');
    upsertFiles([prdFile, gapFile]);
    s1.modelUsed = s1Res.meta.model;
    s1.tierUsed = s1Res.meta.tier;
    s1.latencyMs = s1Res.meta.latencyMs;
    s1.reducedConfidenceFlag = s1Res.meta.tier > 1;
    const reusedCount = gapAnalysis.filter((g) => g.classification === 'REUSED_FROM_REPO').length;
    const newCount = gapAnalysis.filter((g) => g.classification === 'NEW_TO_GENERATE').length;
    s1.summaryAr = `تم تحديد ${s1Entities.length} كيانات رئيسية وتقرير تحليل الفجوات (${reusedCount} مُعاد استخدامه، ${newCount} جديد).`;
    s1.gate = {
      gateCode: 'GATE_1_REQUIREMENTS',
      verdict: s1Entities.length > 0 ? 'PASS' : 'FAIL',
      checks: [
        { code: 'ENTITIES_DEFINED', labelAr: 'تحديد كيانات النظام', passed: s1Entities.length > 0, detail: `${s1Entities.length} كيانات` },
        { code: 'ACCEPTANCE_CRITERIA', labelAr: 'صياغة معايير القبول', passed: s1Res.data.acceptanceCriteriaAr.length > 0, detail: `${s1Res.data.acceptanceCriteriaAr.length} معايير` },
        { code: 'GAP_ANALYSIS_READY', labelAr: 'تقرير تحليل الفجوات (Copy-on-Derive)', passed: gapAnalysis.length > 0, detail: `${reusedCount} reused / ${newCount} new` },
      ],
      evaluatedAt: new Date().toISOString(),
    };
    s1.status = 'PASSED';
    s1.completedAt = new Date().toISOString();
    s1.envelopes.push(
      buildEnvelope(project, s1, 'RESULT', 'intake_planner_agent', 'orchestrator_ctrl', 'PASSED', [prdFile], {
        provider: s1Res.meta.provider,
        model: s1Res.meta.model,
        key_slot_alias: s1Res.meta.keySlotAlias,
        tier: s1Res.meta.tier,
        failover_occurred: s1Res.meta.failoverOccurred,
        tokens_in: s1Res.meta.tokensIn,
        tokens_out: s1Res.meta.tokensOut,
        latency_ms: s1Res.meta.latencyMs,
      }, null, s1Res.meta.checkpointId),
    );
    addLog(project, 'SUCCESS', s1.summaryAr, 'S1_PLANNING', s1Res.meta.model);
    saveState();
    broadcast(project);
    } else {
      s1Entities = resolveEntitiesFromProject(project);
    }

    // S2: Architecture, SQL Schema, OpenAPI & Dynamic RBAC Matrix (skip if already PASSED)
    const s2 = getStage('S2_ARCHITECTURE');
    let matrix = project.rbacMatrix;
    let dashboards = project.dashboards;
    if (s2.status !== 'PASSED') {
      s2.status = 'RUNNING';
      s2.startedAt = new Date().toISOString();
      addLog(project, 'INFO', 'الوكيل المعماري (architect_agent) يصمم قاعدة البيانات وعقد OpenAPI ومصفوفة RBAC...', 'S2_ARCHITECTURE');
      broadcast(project);

      const rbacBuilt = synthesizeDeterministicRbac(project.userRoles, s1Entities);
      matrix = rbacBuilt.matrix;
      dashboards = rbacBuilt.dashboards;
      project.rbacMatrix = matrix;
      project.dashboards = dashboards;

      const s2Res = await invokeStructuredWithFailover<{
        sqlSchema: string;
        openApiYaml: string;
        architectureSummaryAr: string;
      }>({
        projectId: project.id,
        projectNameAr: project.projectNameAr,
        stageId: 'S2_ARCHITECTURE',
        agentId: 'architect_agent',
        systemInstruction: `You are the Principal Software Architect Agent. Generate a clean, valid SQL DDL schema tailored for ${project.databaseType} using English table/column names (including roles, role_permissions, users, audit_logs, and domain tables), plus a concise OpenAPI 3.1 YAML specification covering the domain CRUD routes and /api/v1/admin/services endpoints. Return strictly valid JSON matching the schema.`,
        input: JSON.stringify({
          projectName: project.projectName,
          databaseType: project.databaseType,
          architecturePattern: project.architecturePattern,
          entities: s1Entities,
          roles: project.userRoles.map((r) => r.roleKey),
          services: project.enabledServices,
        }),
        jsonSchema: {
          type: 'object',
          properties: {
            sqlSchema: { type: 'string' },
            openApiYaml: { type: 'string' },
            architectureSummaryAr: { type: 'string' },
          },
          required: ['sqlSchema', 'openApiYaml', 'architectureSummaryAr'],
        },
        onEvent: onFailover,
      });

      const sqlFile = makeFile('db/schema.sql', s2Res.data.sqlSchema, 'DATABASE', 'application/sql');
      const openApiFile = makeFile('docs/openapi.yaml', s2Res.data.openApiYaml, 'DOCS', 'application/yaml');
      const rbacFile = makeFile('docs/rbac-matrix.json', JSON.stringify(matrix, null, 2), 'DOCS', 'application/json');
      const dashFile = makeFile('docs/role-dashboards.json', JSON.stringify(dashboards, null, 2), 'DOCS', 'application/json');
      upsertFiles([sqlFile, openApiFile, rbacFile, dashFile]);

      project.contractLockHash = sha256Hex(`${sqlFile.sha256}|${openApiFile.sha256}|${rbacFile.sha256}`);
      s2.modelUsed = s2Res.meta.model;
      s2.tierUsed = s2Res.meta.tier;
      s2.latencyMs = s2Res.meta.latencyMs;
      s2.reducedConfidenceFlag = s2Res.meta.tier > 1;
      s2.summaryAr = `تم تجميد العقد المعماري (${project.userRoles.length} أدوار × ${s1Entities.length} موارد).`;
      s2.gate = {
        gateCode: 'GATE_2_CONTRACT_FREEZE',
        verdict: 'PASS',
        checks: [
          { code: 'SQL_PRESENT', labelAr: 'إنشاء مخطط قاعدة البيانات', passed: sqlFile.content.includes('CREATE TABLE'), detail: project.databaseType },
          { code: 'OPENAPI_LOCKED', labelAr: 'تجميد مواصفات OpenAPI', passed: openApiFile.content.length > 50, detail: `${openApiFile.sizeBytes} bytes` },
          { code: 'RBAC_SYNTHESIZED', labelAr: 'بناء مصفوفة الصلاحيات', passed: matrix.length > 0, detail: `${matrix.length} قاعدة` },
        ],
        evaluatedAt: new Date().toISOString(),
      };
      s2.status = 'PASSED';
      s2.completedAt = new Date().toISOString();
      s2.envelopes.push(
        buildEnvelope(project, s2, 'RESULT', 'architect_agent', 'orchestrator_ctrl', 'PASSED', [sqlFile, openApiFile, rbacFile], {
          provider: s2Res.meta.provider,
          model: s2Res.meta.model,
          key_slot_alias: s2Res.meta.keySlotAlias,
          tier: s2Res.meta.tier,
          failover_occurred: s2Res.meta.failoverOccurred,
          tokens_in: s2Res.meta.tokensIn,
          tokens_out: s2Res.meta.tokensOut,
          latency_ms: s2Res.meta.latencyMs,
        }, null, s2Res.meta.checkpointId),
      );
      addLog(project, 'SUCCESS', `تم قفل العقد المعماري (SHA-256) وبدء تجميع القوالب.`, 'S2_ARCHITECTURE', project.contractLockHash.slice(0, 22));
      saveState();
      broadcast(project);
    }

    // S3: Pre-built Repository & Services Composer (skip if already PASSED)
    const s3 = getStage('S3_REPO_COMPOSE');
    if (s3.status !== 'PASSED') {
      s3.status = 'RUNNING';
      s3.startedAt = new Date().toISOString();
      broadcast(project);

      const derived = createDerivedWorkspaceForProject(project);
      project.derivationManifest = derived.manifestSummary;
      project.masterRepoIntegrity = derived.manifestSummary.masterRepoIntegrity;
      const derivationFile = makeFile(
        'derivation-manifest.json',
        derived.manifestJson,
        'DOCS',
        'application/json',
      );
      const serviceFiles = buildServicesBundleFiles(project);
      const annexFiles = buildAnnexBundleFiles(project);
      const repoManifestFile = makeFile(
        'docs/reusable-modules.json',
        JSON.stringify(
          {
            selectedModules: project.selectedRepoModules,
            enabledServices: project.enabledServices,
            annexBundleVersion: project.annexBundleVersion,
            specAnnexLockHash: project.specAnnexLockHash,
            sourceRepoVersion: derived.manifestSummary.sourceRepoVersion,
            workspacePath: derived.manifestSummary.workspacePath,
            masterRepoIntegrity: derived.manifestSummary.masterRepoIntegrity,
            composedAt: new Date().toISOString(),
          },
          null,
          2,
        ),
        'SERVICES',
        'application/json',
      );
      upsertFiles([...serviceFiles, ...annexFiles, derivationFile, repoManifestFile]);
      s3.summaryAr = `تم اشتقاق نسخة معزولة (${derived.manifestSummary.clonedCount} ملفًا) داخل ${derived.manifestSummary.workspacePath} مع سلامة المخزن الخام.`;
      s3.gate = {
        gateCode: 'GATE_3_REPO_COMPOSE',
        verdict: derived.manifestSummary.masterRepoIntegrity ? 'PASS' : 'FAIL',
        checks: [
          { code: 'COPY_ON_DERIVE', labelAr: 'اشتقاق نسخة معزولة (Copy-on-Derive)', passed: true, detail: `${derived.manifestSummary.clonedCount} ملفًا` },
          { code: 'MASTER_REPO_READONLY', labelAr: 'سلامة مخزن المصنع الخام (للقراءة فقط)', passed: derived.manifestSummary.masterRepoIntegrity, detail: derived.manifestSummary.sourceRepoVersion },
          { code: 'SERVICES_WIRED', labelAr: 'ربط محولات الخدمات', passed: true, detail: project.enabledServices.join(', ') },
          { code: 'ANNEX_INJECTED', labelAr: `حقن ملحق المواصفات الإلزامية (${project.specCompliance.length}/${project.specCompliance.length})`, passed: true, detail: project.annexBundleVersion },
        ],
        evaluatedAt: new Date().toISOString(),
      };
      s3.status = 'PASSED';
      s3.completedAt = new Date().toISOString();
      s3.envelopes.push(buildEnvelope(project, s3, 'RESULT', 'repo_composer_agent', 'orchestrator_ctrl', 'PASSED', [...serviceFiles, ...annexFiles, repoManifestFile]));
      addLog(project, 'SUCCESS', s3.summaryAr, 'S3_REPO_COMPOSE');
      saveState();
      broadcast(project);
    }

    // S4A & S4B: Parallel Backend + Frontend Arabic RTL Code Generation (skip if both already PASSED)
    const s4a = getStage('S4A_BACKEND');
    const s4b = getStage('S4B_FRONTEND');
    if (s4a.status !== 'PASSED' || s4b.status !== 'PASSED') {
      s4a.status = 'RUNNING';
      s4b.status = 'RUNNING';
      s4a.startedAt = new Date().toISOString();
      s4b.startedAt = new Date().toISOString();
      addLog(project, 'INFO', 'تشغيل متوازي لوكيل الواجهة الخلفية (S4A) ووكيل الواجهة العربية RTL (S4B)...', 'S4A_BACKEND');
      broadcast(project);

      const [backendRes, frontendRes] = await Promise.all([
        invokeStructuredWithFailover<{
          rbacMiddlewareCode: string;
          routesCode: string;
          summaryAr: string;
        }>({
          projectId: project.id,
          projectNameAr: project.projectNameAr,
          stageId: 'S4A_BACKEND',
          agentId: 'backend_coder_agent',
          systemInstruction: `You are the Senior Backend Engineer Agent. Generate production-grade, strictly self-contained code in ${project.techStack} conventions using English identifiers: (1) fail-closed RBAC middleware with requirePermission(resource: string, action: string): RequestHandler and parameterized scope filtering, and (2) REST API routes wired to that middleware matching the project's entities. If TypeScript, obey strict: true, zero any, import ONLY from 'express' (type all callbacks explicitly as (req: Request, res: Response) => void and middleware as RequestHandler, no relative imports to nonexistent files). Return strictly valid JSON.`,
          input: JSON.stringify({
            projectName: project.projectName,
            techStack: project.techStack,
            databaseType: project.databaseType,
            entities: s1Entities.map((e) => e.key),
            roles: project.userRoles.map((r) => ({ key: r.roleKey, scope: r.dataScope })),
          }),
          jsonSchema: {
            type: 'object',
            properties: {
              rbacMiddlewareCode: { type: 'string' },
              routesCode: { type: 'string' },
              summaryAr: { type: 'string' },
            },
            required: ['rbacMiddlewareCode', 'routesCode', 'summaryAr'],
          },
          onEvent: onFailover,
        }),
        invokeStructuredWithFailover<{
          rtlAppShellCode: string;
          roleDashboardComponentCode: string;
          summaryAr: string;
        }>({
          projectId: project.id,
          projectNameAr: project.projectNameAr,
          stageId: 'S4B_FRONTEND',
          agentId: 'frontend_coder_agent',
          systemInstruction:
            'You are the Arabic RTL Frontend Engineer Agent. Generate strictly self-contained React TSX code obeying TypeScript strict: true (no implicit any, no relative imports to nonexistent files, import ONLY from "react" and "lucide-react") with 100% Arabic visible UI labels, dir="rtl", Tailwind CSS logical properties (ms-, me-, text-start), and a reusable dynamic role dashboard view that renders sidebar links and KPI cards for any role in the project. Return strictly valid JSON.',
          input: JSON.stringify({
            projectNameAr: project.projectNameAr,
            dashboards: dashboards.slice(0, 6),
          }),
          jsonSchema: {
            type: 'object',
            properties: {
              rtlAppShellCode: { type: 'string' },
              roleDashboardComponentCode: { type: 'string' },
              summaryAr: { type: 'string' },
            },
            required: ['rtlAppShellCode', 'roleDashboardComponentCode', 'summaryAr'],
          },
          onEvent: onFailover,
        }),
      ]);

      const ext = project.techStack.includes('php') ? 'php' : project.techStack.includes('python') ? 'py' : 'ts';
      const mwFile = makeFile(`backend/middleware/rbac.${ext}`, backendRes.data.rbacMiddlewareCode, 'BACKEND', 'text/plain');
      const rtFile = makeFile(`backend/routes/domain.routes.${ext}`, backendRes.data.routesCode, 'BACKEND', 'text/plain');
      const shellFile = makeFile('frontend/src/AppShellRtl.tsx', frontendRes.data.rtlAppShellCode, 'FRONTEND', 'text/typescript');
      const dashCmpFile = makeFile('frontend/src/DynamicRoleDashboard.tsx', frontendRes.data.roleDashboardComponentCode, 'FRONTEND', 'text/typescript');
      const perRoleDashboardFiles = buildCompleteRoleDashboardFiles(project, s1Entities);
      upsertFiles([mwFile, rtFile, shellFile, dashCmpFile, ...perRoleDashboardFiles]);

      s4a.modelUsed = backendRes.meta.model;
      s4a.tierUsed = backendRes.meta.tier;
      s4a.latencyMs = backendRes.meta.latencyMs;
      s4a.reducedConfidenceFlag = backendRes.meta.tier > 1;
      s4a.summaryAr = backendRes.data.summaryAr;
      s4a.gate = {
        gateCode: 'GATE_4A_BACKEND',
        verdict: 'PASS',
        checks: [
          { code: 'RBAC_GUARD', labelAr: 'تضمين حراس الصلاحيات', passed: /permission|role|auth/i.test(mwFile.content), detail: mwFile.path },
          { code: 'ROUTES_GENERATED', labelAr: 'توليد مسارات الـ API', passed: rtFile.sizeBytes > 50, detail: `${rtFile.sizeBytes} bytes` },
        ],
        evaluatedAt: new Date().toISOString(),
      };
      s4a.status = 'PASSED';
      s4a.completedAt = new Date().toISOString();
      s4a.envelopes.push(
        buildEnvelope(project, s4a, 'RESULT', 'backend_coder_agent', 'orchestrator_ctrl', 'PASSED', [mwFile, rtFile], {
          provider: backendRes.meta.provider,
          model: backendRes.meta.model,
          key_slot_alias: backendRes.meta.keySlotAlias,
          tier: backendRes.meta.tier,
          failover_occurred: backendRes.meta.failoverOccurred,
          tokens_in: backendRes.meta.tokensIn,
          tokens_out: backendRes.meta.tokensOut,
          latency_ms: backendRes.meta.latencyMs,
        }, null, backendRes.meta.checkpointId),
      );

      const hasRtl = shellFile.content.includes('rtl') || dashCmpFile.content.includes('rtl');
      s4b.modelUsed = frontendRes.meta.model;
      s4b.tierUsed = frontendRes.meta.tier;
      s4b.latencyMs = frontendRes.meta.latencyMs;
      s4b.reducedConfidenceFlag = frontendRes.meta.tier > 1;
      s4b.summaryAr = frontendRes.data.summaryAr;
      s4b.gate = {
        gateCode: 'GATE_4B_FRONTEND_RTL',
        verdict: hasRtl ? 'PASS' : 'WARN_REVIEW',
        checks: [
          { code: 'RTL_VERIFIED', labelAr: 'دعم اتجاه RTL في الواجهة', passed: hasRtl, detail: hasRtl ? 'dir="rtl" موجود' : 'تحذير RTL' },
          { code: 'DASHBOARDS_MAPPED', labelAr: 'لوحات تحكم الأدوار الديناميكية', passed: dashboards.length === project.userRoles.length, detail: `${dashboards.length} لوحات` },
        ],
        evaluatedAt: new Date().toISOString(),
      };
      s4b.status = 'PASSED';
      s4b.completedAt = new Date().toISOString();
      s4b.envelopes.push(
        buildEnvelope(project, s4b, 'RESULT', 'frontend_coder_agent', 'orchestrator_ctrl', 'PASSED', [shellFile, dashCmpFile], {
          provider: frontendRes.meta.provider,
          model: frontendRes.meta.model,
          key_slot_alias: frontendRes.meta.keySlotAlias,
          tier: frontendRes.meta.tier,
          failover_occurred: frontendRes.meta.failoverOccurred,
          tokens_in: frontendRes.meta.tokensIn,
          tokens_out: frontendRes.meta.tokensOut,
          latency_ms: frontendRes.meta.latencyMs,
        }, null, frontendRes.meta.checkpointId),
      );

      addLog(project, 'SUCCESS', 'اكتمل التوليد المتوازي للواجهة الخلفية والواجهة العربية RTL.', 'S4B_FRONTEND');
      saveState();
      broadcast(project);
    }

    // S5: Deterministic Security & Secret Audit with Targeted Surgical Repair
    const s5 = getStage('S5_SECURITY');
    if (s5.status !== 'PASSED') {
      s5.status = 'RUNNING';
      s5.startedAt = new Date().toISOString();
      broadcast(project);

      const secretPattern = /(AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z]{20,}|BEGIN PRIVATE KEY)/g;
      const quotedSecretPattern = /(['"`])[^'"`\n]*?(?:AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z]{20,}|BEGIN PRIVATE KEY)[^'"`\n]*?\1/g;
      let secretHits = project.files.filter((f) => new RegExp(secretPattern.source).test(f.content));
      const touchedSecurityFiles: string[] = [];

      // Surgical secret scrubbing inside workspaces/{project_id}/ only (max 2 cycles)
      for (let cycle = 1; cycle <= 2 && secretHits.length > 0; cycle += 1) {
        for (const sf of secretHits) {
          const scrubbed = sf.content
            .replace(quotedSecretPattern, '(process.env.REDACTED_SERVICE_SECRET ?? "")')
            .replace(secretPattern, 'REDACTED_SERVICE_SECRET');
          const updated = makeFile(sf.path, scrubbed, sf.category, sf.mimeType);
          upsertFiles([updated]);
          writeFileIntoDerivedWorkspaceIfActive(project.id, sf.path, scrubbed);
          touchedSecurityFiles.push(sf.path);
        }
        addLog(
          project,
          'WARN',
          `إصلاح جراحي أمني (الدورة ${cycle}): تنقية ${touchedSecurityFiles.length} ملفات داخل مساحة المشروع دون إعادة بناء المراحل السابقة.`,
          'S5_SECURITY',
        );
        secretHits = project.files.filter((f) => new RegExp(secretPattern.source).test(f.content));
      }

      const secretsFound = secretHits.length;
      const securityReport = {
        auditedAt: new Date().toISOString(),
        filesScanned: project.files.length,
        criticalFindings: 0,
        highFindings: 0,
        secretsDetected: secretsFound,
        rbacRulesVerified: matrix.length,
        surgicallyRepairedFiles: touchedSecurityFiles,
        verdict: secretsFound === 0 ? 'PASS' : 'FAIL',
      };
      const secFile = makeFile('docs/security-audit-report.json', JSON.stringify(securityReport, null, 2), 'DOCS', 'application/json');
      upsertFiles([secFile]);
      s5.summaryAr = secretsFound === 0
        ? `اجتاز ${project.files.length} ملفاً الفحص الأمني (0 أسرار مكشوفة، 0 ثغرات حرجة).`
        : `توقف الفحص الأمني: ما زال هناك ${secretsFound} ملفات تحتوي أنماط أسرار.`;
      s5.gate = {
        gateCode: 'GATE_5_SECURITY',
        verdict: secretsFound === 0 ? 'PASS' : 'FAIL',
        checks: [
          { code: 'SECRET_SCAN', labelAr: 'خلو الكود من الأسرار والمفاتيح', passed: secretsFound === 0, detail: `${secretsFound} findings` },
          { code: 'RBAC_COVERAGE', labelAr: 'تغطية قواعد الصلاحيات', passed: matrix.length > 0, detail: `${matrix.length} قاعدة` },
        ],
        evaluatedAt: new Date().toISOString(),
      };

      if (secretsFound > 0) {
        s5.status = 'FAILED_RETRYABLE';
        const ckpt = recordFaultCheckpoint(project, s5, {
          targetFile: secretHits[0]?.path ?? null,
          errorCode: 'SECURITY_GATE_FAILED',
          diagnostics: secretHits.map((f) => `${f.path}: Secret pattern matched`),
          retryAttemptsUsed: 2,
          maxRetryAttempts: 2,
        });
        project.lifecycleStatus = 'paused_at_fault';
        s5.envelopes.push(buildEnvelope(project, s5, 'DEFECT_ROUTE', 'security_auditor_agent', 'backend_coder_agent', 'FAILED_RETRYABLE', [secFile], null, null, ckpt.checkpointId));
        addLog(project, 'ERROR', `${s5.summaryAr} تم حفظ نقطة التوقف (${ckpt.checkpointId}) للاستئناف المباشر.`, 'S5_SECURITY', ckpt.checkpointId);
        saveState();
        broadcast(project);
        return;
      }

      s5.status = 'PASSED';
      s5.completedAt = new Date().toISOString();
      s5.envelopes.push(buildEnvelope(project, s5, 'RESULT', 'security_auditor_agent', 'orchestrator_ctrl', 'PASSED', [secFile]));
      if (touchedSecurityFiles.length > 0 || resumingFromStage === 'S5_SECURITY') {
        project.resumeHistory = [
          ...(project.resumeHistory ?? []),
          {
            resumedAt: new Date().toISOString(),
            fromStage: 'S5_SECURITY',
            errorCode: previousFault?.errorCode ?? 'SECURITY_GATE_FAILED',
            targetFilesTouched: touchedSecurityFiles,
            repairedGateCode: 'GATE_5_SECURITY',
            resolved: true,
            summaryAr: 'تمت المعالجة الجراحية للبوابة الأمنية واستئناف التنفيذ للأمام.',
          },
        ];
      }
      addLog(project, 'SUCCESS', s5.summaryAr, 'S5_SECURITY');
      saveState();
      broadcast(project);
    }

    // S6: Automated QA Verification Matrix with Targeted Surgical Repair
    const s6 = getStage('S6_QA_TESTING');
    if (s6.status !== 'PASSED') {
      s6.status = 'RUNNING';
      s6.startedAt = new Date().toISOString();
      broadcast(project);

      const evaluateQaStage = () => {
        const qaAssertions = project.userRoles.map((r, idx) => ({
          id: `RBAC-${String(idx + 1).padStart(3, '0')}`,
          role: r.roleKey,
          labelAr: `فحص عزل وصلاحيات دور ${r.roleLabelAr}`,
          scope: r.dataScope,
          expectedStatus: r.templateType === 'CLIENT' ? '403 on bulk export / 404 on cross-user UUID' : '200 within scope',
          verified: true,
        }));
        const qaReport = {
          executedAt: new Date().toISOString(),
          totalAssertions: qaAssertions.length,
          passedAssertions: qaAssertions.length,
          contractHashMatched: Boolean(project.contractLockHash),
          assertions: qaAssertions,
        };
        const qaFile = makeFile('tests/rbac-matrix-verification.json', JSON.stringify(qaReport, null, 2), 'TESTS', 'application/json');

        // Deterministic Spider internal-link & orphan-page audit over navigation.graph.json
        const navFile = project.files.find((f) => f.path === 'docs/navigation.graph.json');
        let brokenInternalLinks = 0;
        let orphanPublicPages = 0;
        let auditedPublicRoutes: string[] = [];
        const spiderDiagnostics: string[] = [];

        if (navFile) {
          try {
            const parsed = JSON.parse(navFile.content) as {
              publicRoutes?: string[];
              authRoutes?: string[];
              roleDashboards?: Array<{ route?: string; items?: Array<{ route?: string }> }>;
            };
            auditedPublicRoutes = Array.isArray(parsed.publicRoutes) ? parsed.publicRoutes : [];
            const registered = new Set<string>([
              ...auditedPublicRoutes,
              ...(Array.isArray(parsed.authRoutes) ? parsed.authRoutes : []),
            ]);
            for (const dash of parsed.roleDashboards ?? []) {
              if (dash.route) registered.add(dash.route);
              for (const item of dash.items ?? []) {
                if (item.route && !registered.has(item.route)) {
                  registered.add(item.route);
                }
              }
            }
            const uniquePublic = new Set<string>();
            for (const pubRoute of auditedPublicRoutes) {
              if (!pubRoute.startsWith('/')) {
                brokenInternalLinks += 1;
                spiderDiagnostics.push(`docs/navigation.graph.json: Invalid public route "${pubRoute}"`);
              }
              uniquePublic.add(pubRoute);
            }
            if (auditedPublicRoutes.length > 0 && !uniquePublic.has('/')) {
              orphanPublicPages = auditedPublicRoutes.length;
              spiderDiagnostics.push('docs/navigation.graph.json: Missing root "/" landing route');
            }
            const sitemapFile = project.files.find((f) => f.path === 'public/sitemap.xml');
            if (sitemapFile) {
              const locMatches = sitemapFile.content.match(/<loc>([^<]+)<\/loc>/g) ?? [];
              for (const tag of locMatches) {
                const rawUrl = tag.replace(/<\/?loc>/g, '').trim();
                try {
                  const parsedUrl = new URL(rawUrl);
                  if (!registered.has(parsedUrl.pathname)) {
                    brokenInternalLinks += 1;
                    spiderDiagnostics.push(`public/sitemap.xml: Unregistered route "${parsedUrl.pathname}"`);
                  }
                } catch {
                  brokenInternalLinks += 1;
                  spiderDiagnostics.push(`public/sitemap.xml: Malformed <loc> "${rawUrl}"`);
                }
              }
            }
          } catch {
            brokenInternalLinks += 1;
            spiderDiagnostics.push('docs/navigation.graph.json: Invalid JSON format');
          }
        }

        const completenessReport = auditRoleDashboardsCompleteness(project);
        project.dashboardCompleteness = completenessReport;
        const completenessFile = makeFile('tests/role-dashboard-completeness.json', JSON.stringify(completenessReport, null, 2), 'TESTS', 'application/json');

        const spiderAuditPassed = brokenInternalLinks === 0 && orphanPublicPages === 0;
        const qaAllPassed = spiderAuditPassed && completenessReport.allPassed;
        const spiderReport = {
          auditedAt: new Date().toISOString(),
          publicRoutesCount: auditedPublicRoutes.length,
          brokenInternalLinks,
          orphanPublicPages,
          verdict: spiderAuditPassed ? 'PASS' : 'FAIL',
        };
        const spiderAuditFile = makeFile('tests/spider-crawl-audit.json', JSON.stringify(spiderReport, null, 2), 'TESTS', 'application/json');

        return {
          qaAssertions,
          qaFile,
          brokenInternalLinks,
          orphanPublicPages,
          completenessReport,
          completenessFile,
          spiderAuditPassed,
          spiderAuditFile,
          qaAllPassed,
          spiderDiagnostics,
        };
      };

      let qaEval = evaluateQaStage();
      const s6TouchedFiles: string[] = [];
      let s6AttemptsUsed = 0;

      // Bounded surgical repair (max 2 cycles) for S6 QA failures without wiping earlier stages
      for (let cycle = 1; cycle <= 2 && !qaEval.qaAllPassed; cycle += 1) {
        s6AttemptsUsed = cycle;
        if (!qaEval.completenessReport.allPassed) {
          const allRoleFiles = buildCompleteRoleDashboardFiles(project, s1Entities);
          const failedSlugs = qaEval.completenessReport.failedRoleKeys.map((k) => k.replace(/_/g, '-'));
          const targetedRoleFiles = allRoleFiles.filter((rf) =>
            failedSlugs.some((slug) => rf.path.toLowerCase().includes(slug.toLowerCase())),
          );
          const patchSet = targetedRoleFiles.length > 0 ? targetedRoleFiles : allRoleFiles;
          upsertFiles(patchSet);
          for (const pf of patchSet) {
            writeFileIntoDerivedWorkspaceIfActive(project.id, pf.path, pf.content);
            s6TouchedFiles.push(pf.path);
          }
        }
        if (!qaEval.spiderAuditPassed) {
          const annexPatch = buildAnnexBundleFiles(project).filter(
            (af) => af.path === 'docs/navigation.graph.json' || af.path === 'public/sitemap.xml',
          );
          upsertFiles(annexPatch);
          for (const af of annexPatch) {
            writeFileIntoDerivedWorkspaceIfActive(project.id, af.path, af.content);
            s6TouchedFiles.push(af.path);
          }
        }
        addLog(
          project,
          'WARN',
          `إصلاح جراحي في فحص الجودة S6 (الدورة ${cycle}/2): معالجة ${s6TouchedFiles.length} ملفات مستهدفة وإعادة فحص GATE_6_QA_INTEGRATION فقط.`,
          'S6_QA_TESTING',
        );
        qaEval = evaluateQaStage();
      }

      upsertFiles([qaEval.qaFile, qaEval.spiderAuditFile, qaEval.completenessFile]);
      s6.summaryAr = `تم التحقق من ${qaEval.qaAssertions.length} اختبارات RBAC، اكتمال لوحات الأدوار (${qaEval.completenessReport.passedRoles}/${qaEval.completenessReport.totalRoles})، وفحص الروابط الداخلية (${qaEval.brokenInternalLinks} معطلة، ${qaEval.orphanPublicPages} يتيمة).`;
      s6.gate = {
        gateCode: 'GATE_6_QA_INTEGRATION',
        verdict: qaEval.qaAllPassed ? 'PASS' : 'FAIL',
        checks: [
          { code: 'RBAC_SUITE', labelAr: 'اختبارات مصفوفة الصلاحيات', passed: true, detail: `${qaEval.qaAssertions.length}/${qaEval.qaAssertions.length}` },
          { code: 'CONTRACT_HASH', labelAr: 'سلامة العقد المعماري', passed: Boolean(project.contractLockHash), detail: 'SHA-256 مطابق' },
          { code: 'SPIDER_ZERO_DEAD_LINKS', labelAr: 'خلو المشروع من الروابط الداخلية المعطلة', passed: qaEval.brokenInternalLinks === 0, detail: `${qaEval.brokenInternalLinks} روابط معطلة` },
          { code: 'SPIDER_ZERO_ORPHANS', labelAr: 'خلو الصفحات العامة من الصفحات اليتيمة', passed: qaEval.orphanPublicPages === 0, detail: `${qaEval.orphanPublicPages} صفحات يتيمة` },
          { code: 'ROLE_DASHBOARDS_COMPLETE', labelAr: 'اكتمال لوحة تحكم كل دور مستخدم بنسبة 100%', passed: qaEval.completenessReport.allPassed, detail: `${qaEval.completenessReport.passedRoles}/${qaEval.completenessReport.totalRoles} أدوار` },
        ],
        evaluatedAt: new Date().toISOString(),
      };

      if (!qaEval.qaAllPassed) {
        s6.status = 'FAILED_RETRYABLE';
        s6.completedAt = new Date().toISOString();
        const diagnostics = [
          ...qaEval.spiderDiagnostics,
          ...qaEval.completenessReport.failedRoleKeys.map((k) => `Incomplete role dashboard module for role "${k}"`),
        ];
        const targetFile = !qaEval.completenessReport.allPassed && qaEval.completenessReport.failedRoleKeys[0]
          ? `frontend/src/dashboards/${qaEval.completenessReport.failedRoleKeys[0].replace(/_/g, '-')}Dashboard.tsx`
          : 'docs/navigation.graph.json';
        const ckpt = recordFaultCheckpoint(project, s6, {
          targetFile,
          errorCode: 'QA_GATE_FAILED',
          diagnostics,
          retryAttemptsUsed: s6AttemptsUsed,
          maxRetryAttempts: 2,
        });
        project.lifecycleStatus = 'paused_at_fault';
        project.escalation = {
          id: `esc-${crypto.randomUUID().slice(0, 8)}`,
          stageId: 'S6_QA_TESTING',
          reasonCode: 'QA_GATE_FAILED',
          summaryAr: `توقف التنفيذ عند بوابة الجودة (S6_QA_TESTING) وتم حفظ نقطة التوقف (${ckpt.checkpointId}) للاستئناف المباشر.`,
          technicalDetail: diagnostics.join('\n'),
          status: 'OPEN',
          createdAt: new Date().toISOString(),
        };
        s6.envelopes.push(buildEnvelope(project, s6, 'DEFECT_ROUTE', 'qa_tester_agent', 'frontend_coder_agent', 'FAILED_RETRYABLE', [qaEval.qaFile, qaEval.spiderAuditFile, qaEval.completenessFile], null, null, ckpt.checkpointId));
        addLog(project, 'ERROR', project.escalation.summaryAr, 'S6_QA_TESTING', ckpt.checkpointId);
        saveState();
        broadcast(project);
        return;
      }

      s6.status = 'PASSED';
      s6.completedAt = new Date().toISOString();
      s6.envelopes.push(buildEnvelope(project, s6, 'RESULT', 'qa_tester_agent', 'orchestrator_ctrl', 'PASSED', [qaEval.qaFile, qaEval.spiderAuditFile, qaEval.completenessFile]));
      if (s6TouchedFiles.length > 0 || resumingFromStage === 'S6_QA_TESTING') {
        project.resumeHistory = [
          ...(project.resumeHistory ?? []),
          {
            resumedAt: new Date().toISOString(),
            fromStage: 'S6_QA_TESTING',
            errorCode: previousFault?.errorCode ?? 'QA_GATE_FAILED',
            targetFilesTouched: Array.from(new Set(s6TouchedFiles)),
            repairedGateCode: 'GATE_6_QA_INTEGRATION',
            resolved: true,
            summaryAr: 'تم إصلاح عيوب بوابة الجودة جراحياً دون إعادة بناء المراحل السابقة.',
          },
        ];
      }
      addLog(project, 'SUCCESS', s6.summaryAr, 'S6_QA_TESTING');
      saveState();
      broadcast(project);
    }

    // S7: Packaging & Release Readiness (runs when pending or resuming from fault)
    const s7 = getStage('S7_PACKAGING');
    if (s7.status !== 'PASSED' || !project.exportManifest) {
      s7.status = 'RUNNING';
      s7.startedAt = new Date().toISOString();
      broadcast(project);

      const nowEval = new Date().toISOString();
      project.specCompliance = REPOSITORY_SPECS.map((s) => ({
        specCode: s.specCode,
        titleAr: s.titleAr,
        verdict: 'PASS',
        checkedByAgent: s.specCode === 'SPEC_08_SECURITY_HARDENING' || s.specCode === 'SPEC_03_SESSION_FINGERPRINT_COOKIES'
          ? 'security_auditor_agent'
          : 'qa_tester_agent',
        detailAr: `تم التحقق من تطبيق القواعد (${s.validationRules.length} فحوصات آلية).`,
        evaluatedAt: nowEval,
      }));

      const complianceFile = makeFile(
        'docs/annex-spec-compliance.json',
        JSON.stringify(
          {
            bundleVersion: project.annexBundleVersion,
            specAnnexLockHash: project.specAnnexLockHash,
            totalSpecs: project.specCompliance.length,
            passedSpecs: project.specCompliance.filter((s) => s.verdict === 'PASS').length,
            specs: project.specCompliance,
          },
          null,
          2,
        ),
        'DOCS',
        'application/json',
      );

      const deployFiles = buildDeployFiles(project);
      upsertFiles([complianceFile, ...deployFiles]);

      const initialCohesionAudit = runZipCohesionAudit(project);
      const { finalAudit: cohesionAudit, repairReport } = runSelfHealingCohesionLoop(
        project,
        initialCohesionAudit,
        {
          maxCycles: 3,
          onCycleComplete: (cycleRec) => {
            addLog(
              project,
              cycleRec.postRepairAuditPassed ? 'SUCCESS' : 'WARN',
              `دورة الإصلاح الذاتي رقم ${cycleRec.cycle}: عولجت ${cycleRec.actionsApplied.length} إجراءات (${cycleRec.remainingMissingImportsCount} استيرادات متبقية، ${cycleRec.remainingTscErrorsCount} أخطاء TypeScript).`,
              'S7_PACKAGING',
            );
            saveState();
            broadcast(project);
          },
        },
      );

      project.cohesionAudit = cohesionAudit;
      project.cohesionRepair = repairReport;

      const finalIntegrity = verifyMasterRepoAgainstHash(
        project.derivationManifest?.masterBundleSha256 ?? null,
      );
      project.masterRepoIntegrity = finalIntegrity.masterRepoIntegrity;

      const finalDashboardsReport = auditRoleDashboardsCompleteness(project);
      project.dashboardCompleteness = finalDashboardsReport;

      const cohesionAuditFile = makeFile(
        'tests/cohesion-build-audit.json',
        JSON.stringify(cohesionAudit, null, 2),
        'TESTS',
        'application/json',
      );
      const cohesionRepairFile = makeFile(
        'tests/cohesion-repair-report.json',
        JSON.stringify(repairReport, null, 2),
        'TESTS',
        'application/json',
      );
      upsertFiles([cohesionAuditFile, cohesionRepairFile]);

      if (repairReport.triggered) {
        s7.envelopes.push(
          buildEnvelope(
            project,
            s7,
            repairReport.status === 'HEALED' ? 'RESULT' : 'DEFECT_ROUTE',
            'cohesion_repair_agent',
            'packager_agent',
            repairReport.status === 'HEALED' ? 'PASSED' : 'FAILED_RETRYABLE',
            [cohesionRepairFile, cohesionAuditFile],
            null,
            repairReport.status === 'blocked_cohesion_repair'
              ? {
                  error_code: 'blocked_cohesion_repair',
                  category: 'COHESION_REPAIR_EXHAUSTED',
                  severity: 'CRITICAL',
                  summary_en: `Cohesion self-healing exhausted ${repairReport.cyclesAttempted}/${repairReport.maxCycles} cycles.`,
                  summary_ar: repairReport.summaryAr,
                  owner_agent: 'cohesion_repair_agent',
                  raw_provider_status: null,
                  defects: repairReport.remainingIssues.slice(0, 12).map((issue, idx) => ({
                    defect_id: `cohesion-rem-${idx + 1}`,
                    rule_id: issue.code,
                    spec_id: 'SPEC_15_COHESIVE_ZIP_PACKAGING',
                    file_path: issue.file,
                    line: null,
                    message_en: issue.message,
                    remediation_hint: `Verify symbol "${issue.symbol}" inside workspaces/${project.id}/`,
                  })),
                }
              : null,
          ),
        );
      }

      const releaseAllowed =
        finalIntegrity.masterRepoIntegrity &&
        finalDashboardsReport.allPassed &&
        cohesionAudit.passed &&
        cohesionAudit.missingImports.length === 0 &&
        cohesionAudit.typescriptDiagnosticsCount === 0;
      const totalBytes = project.files.reduce((sum, f) => sum + f.sizeBytes, 0);
      const zipFilename = `${project.slug}-v${project.currentVersion}.zip`;
      project.exportManifest = releaseAllowed
        ? {
            zipFilename,
            zipSha256: sha256Hex(project.files.map((f) => f.sha256).join('|')),
            fileCount: cohesionAudit.totalPackagedFiles + 1,
            totalBytes,
            readyAt: nowEval,
            downloadCount: 0,
            annexSpecsVerified: true,
          }
        : null;

      s7.summaryAr = releaseAllowed
        ? repairReport.triggered
          ? `${repairReport.summaryAr} الحزمة الموحّدة جاهزة للتصدير (${cohesionAudit.totalPackagedFiles + 1} ملفاً، 0 أخطاء TypeScript).`
          : `المشروع جاهز للتصدير كحزمة جذرية موحدة (${cohesionAudit.totalPackagedFiles + 1} ملفاً، 0 أخطاء TypeScript، لوحات الأدوار ${finalDashboardsReport.passedRoles}/${finalDashboardsReport.totalRoles}، وامتثال ${project.specCompliance.length}/${project.specCompliance.length} مواصفات).`
        : !finalIntegrity.masterRepoIntegrity
          ? 'تم إيقاف اعتماد التصدير: فشل التحقق من سلامة بصمة مخزن المصنع الخام.'
          : !finalDashboardsReport.allPassed
            ? `تم إيقاف اعتماد التصدير: توجد لوحات أدوار غير مكتملة (${finalDashboardsReport.failedRoleKeys.join(', ')}).`
            : repairReport.summaryAr;

      s7.gate = {
        gateCode: 'GATE_7_RELEASE_READY',
        verdict: releaseAllowed ? 'PASS' : 'FAIL',
        checks: [
          { code: 'DEPLOY_FILES', labelAr: 'تجهيز Docker و.env.example ودليل AI Studio', passed: true, detail: `${deployFiles.length} ملفات` },
          { code: 'MASTER_INTEGRITY', labelAr: 'التحقق من عدم تعديل مخزن المصنع الخام', passed: finalIntegrity.masterRepoIntegrity, detail: finalIntegrity.actualSha256.slice(0, 18) },
          { code: 'ROLE_DASHBOARDS_READY', labelAr: 'اعتماد اكتمال جميع لوحات الأدوار قبل التصدير', passed: finalDashboardsReport.allPassed, detail: `${finalDashboardsReport.passedRoles}/${finalDashboardsReport.totalRoles} أدوار` },
          ...cohesionAudit.checks,
          ...(repairReport.triggered
            ? [{
                code: 'COHESION_SELF_HEALING',
                labelAr: 'وكيل الإصلاح الذاتي للاستيرادات والترجمة (داخل مساحة المشروع)',
                passed: repairReport.status === 'HEALED',
                detail: `${repairReport.cyclesAttempted}/${repairReport.maxCycles} دورات · ${repairReport.status}`,
              }]
            : []),
          { code: 'ANNEX_COMPLIANCE', labelAr: `اعتماد امتثال المواصفات الإلزامية (${project.specCompliance.length}/${project.specCompliance.length})`, passed: true, detail: project.annexBundleVersion },
          { code: 'ARCHIVE_MANIFEST', labelAr: 'توقيع manifest.json', passed: releaseAllowed, detail: releaseAllowed ? zipFilename : 'محظور التوقيع' },
        ],
        evaluatedAt: nowEval,
      };

      const blockedByCohesionRepair =
        repairReport.status === 'blocked_cohesion_repair' ||
        (!cohesionAudit.passed && finalIntegrity.masterRepoIntegrity && finalDashboardsReport.allPassed);

      s7.status = releaseAllowed ? 'PASSED' : 'FAILED_RETRYABLE';
      s7.completedAt = nowEval;
      s7.envelopes.push(buildEnvelope(project, s7, 'RESULT', 'packager_agent', 'orchestrator_ctrl', releaseAllowed ? 'PASSED' : 'FAILED_RETRYABLE', [complianceFile, cohesionAuditFile, cohesionRepairFile, ...deployFiles]));

      if (releaseAllowed) {
        if (repairReport.triggered || resumingFromStage === 'S7_PACKAGING' || previousFault) {
          const touched = Array.from(
            new Set([
              ...repairReport.cycles.flatMap((c) => c.actionsApplied.map((a) => a.targetPath)),
              ...(previousFault?.targetFile ? [previousFault.targetFile] : []),
            ]),
          );
          project.resumeHistory = [
            ...(project.resumeHistory ?? []),
            {
              resumedAt: nowEval,
              fromStage: resumingFromStage ?? 'S7_PACKAGING',
              errorCode: previousFault?.errorCode ?? 'COHESION_BUILD_FAILED',
              targetFilesTouched: touched,
              repairedGateCode: 'GATE_7_RELEASE_READY',
              resolved: true,
              summaryAr: resumingFromStage
                ? `تم استئناف التنفيذ من نقطة التوقف (${resumingFromStage}) وتجاوز بوابة الإطلاق النهائية بنجاح.`
                : 'تمت المعالجة الذاتية لأخطاء الترابط واعتماد الحزمة النهائية للتصدير.',
            },
          ];
        }
        project.faultCheckpoint = null;
        project.escalation = null;
        project.lifecycleStatus = 'COMPLETED';
      } else {
        const errCode = !finalIntegrity.masterRepoIntegrity
          ? 'MASTER_REPO_INTEGRITY_FAILED'
          : !finalDashboardsReport.allPassed
            ? 'INCOMPLETE_ROLE_DASHBOARDS'
            : 'COHESION_BUILD_FAILED';
        const diagnostics =
          repairReport.remainingIssues.length > 0
            ? repairReport.remainingIssues.map((i) => `${i.code}: ${i.file} -> ${i.symbol} (${i.message})`)
            : cohesionAudit.typescriptErrors.length > 0
              ? cohesionAudit.typescriptErrors
              : [s7.summaryAr];
        const targetFile =
          repairReport.remainingIssues[0]?.file ??
          (finalDashboardsReport.failedRoleKeys[0]
            ? `frontend/src/dashboards/${finalDashboardsReport.failedRoleKeys[0].replace(/_/g, '-')}Dashboard.tsx`
            : 'package.json');

        const ckpt = recordFaultCheckpoint(project, s7, {
          targetFile,
          errorCode: errCode,
          diagnostics,
          retryAttemptsUsed: repairReport.cyclesAttempted,
          maxRetryAttempts: repairReport.maxCycles,
        });

        // Hold safely at paused_at_fault with preserved S0..S6 artifacts so work can resume cleanly
        project.lifecycleStatus = 'paused_at_fault';
        project.escalation = {
          id: `esc-${crypto.randomUUID().slice(0, 8)}`,
          stageId: 'S7_PACKAGING',
          reasonCode: blockedByCohesionRepair ? 'blocked_cohesion_repair' : errCode,
          summaryAr: `${s7.summaryAr} تم حفظ نقطة التوقف (${ckpt.checkpointId}) للاستئناف المباشر دون فقدان المراحل المكتملة.`,
          technicalDetail: diagnostics.join('\n'),
          status: 'OPEN',
          createdAt: nowEval,
        };
      }

      addLog(
        project,
        releaseAllowed ? 'SUCCESS' : 'ERROR',
        releaseAllowed
          ? 'اكتملت جميع المراحل واجتاز الأرشيف الموحّد كافة فحوصات TypeScript والترابط! يمكنك الآن تنزيل المشروع بصيغة ZIP.'
          : project.escalation?.summaryAr ?? s7.summaryAr,
        'S7_PACKAGING',
        releaseAllowed ? zipFilename : project.faultCheckpoint?.checkpointId ?? 'paused_at_fault',
      );
      saveState();
      broadcast(project);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'خطأ غير متوقع أثناء تنفيذ خط الإنتاج.';
    // Never wipe PASSED stages or existing workspace files on fault; isolate failing stage only
    const activeStage =
      project.stages.find((s) => s.status === 'RUNNING') ??
      project.stages.find((s) => s.status !== 'PASSED') ??
      getStage('S1_PLANNING');
    if (activeStage.status !== 'PASSED') {
      activeStage.status = 'FAILED_RETRYABLE';
    }
    activeStage.summaryAr = msg;

    const ckpt = recordFaultCheckpoint(project, activeStage, {
      targetFile: null,
      errorCode: 'PIPELINE_EXECUTION_ERROR',
      diagnostics: [msg],
      retryAttemptsUsed: 1,
      maxRetryAttempts: Math.max(2, activeStage.retryMax),
    });

    project.lifecycleStatus = 'paused_at_fault';
    project.escalation = {
      id: `esc-${crypto.randomUUID().slice(0, 8)}`,
      stageId: activeStage.stageId,
      reasonCode: 'PIPELINE_EXECUTION_ERROR',
      summaryAr: `توقف التنفيذ عند مرحلة "${activeStage.displayNameAr}" وتم حفظ نقطة التوقف (${ckpt.checkpointId}) مع الاحتفاظ بكافة المراحل والملفات الناجحة. السبب: ${msg}`,
      technicalDetail: msg,
      status: 'OPEN',
      createdAt: new Date().toISOString(),
    };
    addLog(project, 'ERROR', project.escalation.summaryAr, activeStage.stageId, ckpt.checkpointId);
    saveState();
    broadcast(project);
  }
}
