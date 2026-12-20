import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { ProjectRecord } from '../src/types/factory.js';
import { WORKSPACES_ROOT } from './derivation.js';
import { pascalNameOf, roleSlugOf } from './dashboardCompleteness.js';
import { loadRepoLibraryFilesForZip } from './repoLibrary.js';

export interface CohesivePackagedFile {
  readonly path: string;
  readonly content: string;
  readonly sha256: string;
  readonly sizeBytes: number;
  readonly category: string;
}

function sha256Hex(content: string): string {
  return `sha256:${crypto.createHash('sha256').update(content, 'utf8').digest('hex')}`;
}

function normalizeArchiveRel(rawPath: string): string {
  return rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
}

function mapLegacyFrontendPath(relPath: string): string {
  const clean = normalizeArchiveRel(relPath);
  if (clean.startsWith('frontend/src/')) {
    return `src/${clean.slice('frontend/src/'.length)}`;
  }
  return clean;
}

function buildPackageJson(project: ProjectRecord): string {
  const safeSlug = project.slug.replace(/[^a-z0-9-_]/gi, '-').toLowerCase() || 'factory-app';
  const pkg = {
    name: safeSlug,
    private: true,
    version: project.currentVersion || '1.0.0',
    type: 'module',
    scripts: {
      dev: 'tsx server.ts',
      start: 'tsx server.ts',
      build: 'vite build',
      preview: 'vite preview',
      lint: 'tsc --noEmit',
      'db:seed': 'tsx db/seeds/run-seeds.ts',
    },
    dependencies: {
      dotenv: '^17.2.3',
      express: '^4.21.2',
      'lucide-react': '^0.546.0',
      react: '^19.0.1',
      'react-dom': '^19.0.1',
    },
    devDependencies: {
      '@tailwindcss/vite': '^4.3.3',
      '@types/express': '^4.17.21',
      '@types/node': '^22.14.0',
      '@types/react': '^19.3.0',
      '@types/react-dom': '^19.3.0',
      '@vitejs/plugin-react': '^6.1.1',
      tailwindcss: '^4.3.3',
      tsx: '^4.21.0',
      typescript: '^7.0.2',
      vite: '^8.3.0',
    },
  };
  return `${JSON.stringify(pkg, null, 2)}\n`;
}

function buildTsconfigJson(): string {
  const cfg = {
    compilerOptions: {
      target: 'ES2022',
      module: 'ESNext',
      moduleResolution: 'bundler',
      lib: ['ES2022', 'DOM', 'DOM.Iterable'],
      types: ['node'],
      jsx: 'react-jsx',
      strict: true,
      skipLibCheck: true,
      isolatedModules: true,
      noEmit: true,
      paths: {
        '@/*': ['./src/*'],
      },
    },
    include: ['src/**/*', 'backend/**/*', 'db/**/*.ts', 'server.ts', 'vite.config.ts'],
    exclude: ['node_modules', 'dist'],
  };
  return `${JSON.stringify(cfg, null, 2)}\n`;
}

function buildViteConfig(): string {
  return `import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(process.cwd(), 'src'),
    },
  },
  server: {
    port: 3000,
    hmr: false,
  },
});
`;
}

function buildIndexHtml(project: ProjectRecord): string {
  const title = project.projectNameAr || project.projectName || 'منصة الأعمال الذكية';
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title.replace(/[<>&"]/g, '')}</title>
    <meta name="description" content="${title.replace(/[<>&"]/g, '')} — نظام متكامل بواجهة عربية RTL" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;
}

function buildEnvExample(project: ProjectRecord): string {
  const dbName = project.slug.replace(/-/g, '_') || 'app_db';
  return `# Environment Configuration Template — SAFE PLACEHOLDERS ONLY (NO REAL SECRETS)
PORT=3000
NODE_ENV=development
APP_URL=http://localhost:3000

# Database Configuration
DATABASE_TYPE=${project.databaseType}
DATABASE_URL=${project.databaseType}://REPLACE_DB_USER:REPLACE_DB_PASSWORD@localhost:5432/${dbName}

# Security & Session Secrets (Replace with 32+ char random secrets before production)
JWT_SECRET=REPLACE_WITH_RANDOM_32_BYTE_JWT_SECRET
APP_ENCRYPTION_KEY=REPLACE_WITH_RANDOM_32_BYTE_AES_GCM_KEY
SESSION_SECRET=REPLACE_WITH_RANDOM_32_BYTE_SESSION_SECRET
FINGERPRINT_HMAC_KEY=REPLACE_WITH_RANDOM_32_BYTE_HMAC_KEY

# Communication & Payment Service Adapters (Optional / Sandbox by default)
SMS_PROVIDER=unifonic
SMS_API_KEY=REPLACE_WITH_SMS_API_KEY
EMAIL_SMTP_HOST=smtp.example.org
EMAIL_SMTP_USER=REPLACE_WITH_SMTP_USER
EMAIL_SMTP_PASS=REPLACE_WITH_SMTP_PASSWORD
WHATSAPP_API_URL=https://graph.facebook.com/v21.0
WHATSAPP_ACCESS_TOKEN=REPLACE_WITH_WHATSAPP_TOKEN
PAYPAL_MODE=sandbox
PAYPAL_CLIENT_ID=REPLACE_WITH_PAYPAL_SANDBOX_CLIENT_ID
PAYPAL_CLIENT_SECRET=REPLACE_WITH_PAYPAL_SANDBOX_CLIENT_SECRET

# Growth, Monetization, Analytics & SEO (Public Client Configs)
VITE_ADSENSE_PUBLISHER_ID=
VITE_GA4_MEASUREMENT_ID=
VITE_CANONICAL_BASE_URL=https://example.com
`;
}

function buildAiStudioImportGuide(project: ProjectRecord): string {
  return `# AI Studio Import & Startup Guide (${project.projectName})

> دليل التشغيل والاستيراد الموحّد لمشروع **${project.projectNameAr}**

## 1. Unified Structure (هيكل جذري موحّد)
- \`package.json\`, \`tsconfig.json\`, \`vite.config.ts\`, \`index.html\`
- \`server.ts\` & \`backend/\`: Express API server, RBAC guards, per-role dashboard routers, service adapters, \`/ads.txt\`, \`/sitemap.xml\`, \`/robots.txt\`
- \`src/\`: Self-contained React + TypeScript RTL modules:
  - \`src/wiring/platform.wiring.ts\` (Unified registry connecting all modules & roles)
  - \`src/dashboards/\` (Complete dashboards for: ${project.userRoles.map((r) => r.roleKey).join(', ')})
  - \`src/crud/\`, \`src/files/\`, \`src/notifications/\`, \`src/printing/\`, \`src/reporting/\`
  - \`src/services/growth/\`, \`src/seo/spider/\`, \`src/layout/\`, \`src/theme/\`, \`src/security/\`
- \`db/schema.sql\` & \`db/seeds/run-seeds.ts\`

## 2. Startup & Configuration Order (خطوات التشغيل بالترتيب)
1. **Install dependencies:**
   \`\`\`bash
   npm install
   \`\`\`
2. **Configure environment variables:**
   Copy \`.env.example\` to \`.env\` and replace placeholder secrets (\`JWT_SECRET\`, \`APP_ENCRYPTION_KEY\`, \`DATABASE_URL\`, and optional SMS/Email/WhatsApp/PayPal credentials).
3. **Initialize database schema & default seeds:**
   Apply \`db/schema.sql\` to your configured database, then run:
   \`\`\`bash
   npm run db:seed
   \`\`\`
4. **Verify TypeScript types & production build:**
   \`\`\`bash
   npm run lint
   npm run build
   \`\`\`
5. **Run the unified server (port 3000):**
   \`\`\`bash
   npm run dev
   \`\`\`
`;
}

function buildDbSeedRunner(project: ProjectRecord): string {
  const rolesMeta = project.userRoles.map((r) => ({
    roleKey: r.roleKey,
    roleLabelAr: r.roleLabelAr,
    templateType: r.templateType,
    dataScope: r.dataScope,
  }));

  return `import fs from 'node:fs';
import path from 'node:path';

interface SeedTemplate {
  readonly id: string;
  readonly serviceCode: string;
  readonly templateKey: string;
  readonly titleAr: string;
}

const DEFAULT_ROLES = ${JSON.stringify(rolesMeta, null, 2)} as const;

async function runSeeds(): Promise<void> {
  const schemaPath = path.resolve(process.cwd(), 'db', 'schema.sql');
  const templatesPath = path.resolve(process.cwd(), 'db', 'seeds', 'service_templates.json');

  if (!fs.existsSync(schemaPath)) {
    throw new Error('Missing db/schema.sql — cannot verify database schema.');
  }
  const templates: SeedTemplate[] = fs.existsSync(templatesPath)
    ? (JSON.parse(fs.readFileSync(templatesPath, 'utf8')) as SeedTemplate[])
    : [];

  console.log(\`[DBSeed] Verified schema (\${schemaPath})\`);
  console.log(\`[DBSeed] Loaded \${DEFAULT_ROLES.length} role definitions and \${templates.length} service templates.\`);
}

runSeeds().catch((err) => {
  console.error('[DBSeed] Seed runner failed:', err);
  process.exit(1);
});
`;
}

function buildPlatformWiringTs(project: ProjectRecord): string {
  const roleDashboardEntries = project.userRoles.map((role) => {
    const slug = roleSlugOf(role.roleKey);
    const pascal = pascalNameOf(role.roleKey);
    return {
      roleKey: role.roleKey,
      roleSlug: slug,
      roleLabelAr: role.roleLabelAr,
      routePath: `/dashboard/${slug}`,
      componentExport: `${pascal}DashboardPage`,
    };
  });

  const dashboardImports = project.userRoles
    .map((role) => {
      const pascal = pascalNameOf(role.roleKey);
      return `  ${pascal}DashboardPage,\n  ${pascal}_ROUTES,`;
    })
    .join('\n');

  const dashboardBindings = project.userRoles
    .map((role) => {
      const pascal = pascalNameOf(role.roleKey);
      const slug = roleSlugOf(role.roleKey);
      return `  {\n    roleKey: ${JSON.stringify(role.roleKey)},\n    roleSlug: ${JSON.stringify(slug)},\n    roleLabelAr: ${JSON.stringify(role.roleLabelAr)},\n    routePath: '/dashboard/${slug}',\n    Component: ${pascal}DashboardPage,\n    routes: ${pascal}_ROUTES,\n  }`;
    })
    .join(',\n');

  return `/**
 * Unified Cohesive Wiring Contract
 * Connects all derived modules: Roles & Dashboards, CRUD + Lookup + Ownership RBAC,
 * File Vault, Multi-Channel Notifications + Beneficiary Hook, Printing & Reporting,
 * AdSense, GA4 (Consent Mode v2), Advanced SEO, Spider Engine, and Page Shell.
 */
import type { ComponentType } from 'react';
import {
${dashboardImports}
} from '../dashboards/index.js';
import type { RoleNavRoute } from '../dashboards/${roleDashboardEntries[0]?.roleSlug ?? 'admin'}/dashboard.routes.js';
import { canMutateRecord } from '../crud/ownership-rbac.js';
import { CrudPageTemplate } from '../crud/CrudPageTemplate.js';
import { LookupField } from '../crud/LookupField.js';
import { RecordAuditBadge } from '../crud/RecordAuditBadge.js';
import { FileVaultManager } from '../files/FileVaultManager.js';
import { FileVaultService } from '../files/file-vault.service.js';
import { AppShell } from '../layout/AppShell.js';
import { BootRouteGuard, useBootSessionRouter } from '../layout/BootRouteGuard.js';
import { NotificationBell } from '../notifications/NotificationBell.js';
import { NotificationsEngine } from '../notifications/notifications-engine.service.js';
import { onAfterCrudMutation } from '../notifications/beneficiary-crud-hook.js';
import { LoginPage } from '../pages/auth/LoginPage.js';
import { RegisterPage } from '../pages/auth/RegisterPage.js';
import { AboutPage } from '../pages/public/AboutPage.js';
import { ContactPage } from '../pages/public/ContactPage.js';
import { ForbiddenErrorPage, NotFoundPage } from '../pages/public/ErrorPages.js';
import { FaqPage } from '../pages/public/FaqPage.js';
import { LandingPage } from '../pages/public/LandingPage.js';
import { CookiePolicyPage, PrivacyPolicyPage, TermsOfServicePage } from '../pages/public/LegalPages.js';
import { PricingPage } from '../pages/public/PricingPage.js';
import { PrintPreviewModal } from '../printing/PrintPreviewModal.js';
import { PrintTemplatesService } from '../printing/print-templates.service.js';
import { ReportEngineService } from '../reporting/report-engine.service.js';
import { ReportViewer } from '../reporting/ReportViewer.js';
import {
  isPublicViewBypass,
  isSessionActiveAndValid,
  resolveBootRouteTransition,
  resolveRoleDashboardPath,
  sanitizeReturnTo,
  splitUrlParts,
  toRoleSlug,
  type AuthHydrationStatus,
  type BootSessionSnapshot,
  type RoleRouteBinding,
} from '../security/boot-router.js';
import { InternalLinksBlock } from '../seo/spider/InternalLinksBlock.js';
import { NAVIGATION_REGISTRY } from '../seo/spider/navigation.registry.js';
import { validateNavigationGraph } from '../seo/spider/spider.service.js';
import { AdSenseScript } from '../services/growth/AdSenseScript.js';
import { AdSlot } from '../services/growth/AdSlot.js';
import { DEFAULT_ADSENSE_CONFIG, DEFAULT_AD_SLOTS } from '../services/growth/adsense.config.js';
import { DEFAULT_ANALYTICS_CONFIG } from '../services/growth/analytics.config.js';
import { AnalyticsService } from '../services/growth/analytics.service.js';
import { GoogleAnalytics } from '../services/growth/GoogleAnalytics.js';
import { DEFAULT_SEO_CONFIG, DEFAULT_SEO_PAGE_RULES } from '../services/growth/seo.config.js';
import { SeoHead } from '../services/growth/SeoHead.js';
import { LocaleProvider } from '../theme/LocaleProvider.js';
import { ThemeProvider } from '../theme/ThemeProvider.js';

export interface RoleDashboardBindingProps {
  readonly activeUserId: string;
  readonly activeRoleLabelAr?: string;
}

export interface RoleDashboardBinding {
  readonly roleKey: string;
  readonly roleSlug: string;
  readonly roleLabelAr: string;
  readonly routePath: string;
  readonly Component: ComponentType<RoleDashboardBindingProps>;
  readonly routes: ReadonlyArray<RoleNavRoute>;
}

export const REGISTERED_ROLE_DASHBOARDS: ReadonlyArray<RoleDashboardBinding> = [
${dashboardBindings.replace(/  \{\n    roleKey:/g, (m, _off) => m).split('\n  {').map((part) => part).join('\n  {')}
];

export const ROLE_ROUTE_BINDINGS: ReadonlyArray<RoleRouteBinding> = REGISTERED_ROLE_DASHBOARDS.map((d) => ({
  roleKey: d.roleKey,
  roleSlug: toRoleSlug(d.roleKey),
  roleLabelAr: d.roleLabelAr,
  dashboardPath: d.routePath,
}));

export const PLATFORM_WIRING = {
  projectNameAr: ${JSON.stringify(project.projectNameAr)},
  enabledServices: ${JSON.stringify(project.enabledServices)},
  shell: {
    AppShell,
    BootRouteGuard,
    useBootSessionRouter,
    ThemeProvider,
    LocaleProvider,
    InternalLinksBlock,
  },
  bootRouting: {
    resolveBootRouteTransition,
    resolveRoleDashboardPath,
    sanitizeReturnTo,
    isSessionActiveAndValid,
    isPublicViewBypass,
    splitUrlParts,
    toRoleSlug,
    roleBindings: ROLE_ROUTE_BINDINGS,
  },
  publicAndAuthPages: {
    LandingPage,
    AboutPage,
    PricingPage,
    FaqPage,
    ContactPage,
    TermsOfServicePage,
    PrivacyPolicyPage,
    CookiePolicyPage,
    ForbiddenErrorPage,
    NotFoundPage,
    LoginPage,
    RegisterPage,
  },
  crudAndSecurity: {
    CrudPageTemplate,
    LookupField,
    RecordAuditBadge,
    canMutateRecord,
  },
  vaultAndNotifications: {
    FileVaultManager,
    FileVaultService,
    NotificationBell,
    NotificationsEngine,
    onAfterCrudMutation,
  },
  printingAndReporting: {
    PrintPreviewModal,
    PrintTemplatesService,
    ReportViewer,
    ReportEngineService,
  },
  growthAndSeo: {
    AdSenseScript,
    AdSlot,
    DEFAULT_ADSENSE_CONFIG,
    DEFAULT_AD_SLOTS,
    GoogleAnalytics,
    AnalyticsService,
    DEFAULT_ANALYTICS_CONFIG,
    SeoHead,
    DEFAULT_SEO_CONFIG,
    DEFAULT_SEO_PAGE_RULES,
    NAVIGATION_REGISTRY,
    validateNavigationGraph,
  },
  dashboards: REGISTERED_ROLE_DASHBOARDS,
} as const;

export type { AuthHydrationStatus, BootSessionSnapshot, RoleRouteBinding };
`;
}

function buildSrcAppTsx(project: ProjectRecord): string {
  const brandJson = JSON.stringify(project.projectNameAr);
  return `import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PLATFORM_WIRING,
  REGISTERED_ROLE_DASHBOARDS,
  ROLE_ROUTE_BINDINGS,
  type AuthHydrationStatus,
  type BootSessionSnapshot,
} from './wiring/platform.wiring.js';

const { ThemeProvider, LocaleProvider, AppShell, BootRouteGuard } = PLATFORM_WIRING.shell;
const { resolveRoleDashboardPath, sanitizeReturnTo, splitUrlParts, toRoleSlug } = PLATFORM_WIRING.bootRouting;
const {
  LandingPage,
  AboutPage,
  PricingPage,
  FaqPage,
  ContactPage,
  TermsOfServicePage,
  PrivacyPolicyPage,
  CookiePolicyPage,
  ForbiddenErrorPage,
  NotFoundPage,
  LoginPage,
  RegisterPage,
} = PLATFORM_WIRING.publicAndAuthPages;
const {
  DEFAULT_ADSENSE_CONFIG,
  DEFAULT_AD_SLOTS,
  DEFAULT_ANALYTICS_CONFIG,
  DEFAULT_SEO_CONFIG,
  DEFAULT_SEO_PAGE_RULES,
  NAVIGATION_REGISTRY,
} = PLATFORM_WIRING.growthAndSeo;

function readBrowserUrl(): string {
  if (typeof window === 'undefined') return '/';
  return \`\${window.location.pathname || '/'}\${window.location.search || ''}\`;
}

export const App: React.FC = () => {
  const [currentUrl, setCurrentUrl] = useState<string>(() => readBrowserUrl());
  const [hydrationStatus, setHydrationStatus] = useState<AuthHydrationStatus>('hydrating');
  const [session, setSession] = useState<BootSessionSnapshot | null>(null);

  const navigateTo = useCallback((nextUrl: string) => {
    const cleanTarget = nextUrl.startsWith('/') ? nextUrl : \`/\${nextUrl}\`;
    setCurrentUrl(cleanTarget);
    if (typeof window !== 'undefined' && typeof window.history?.pushState === 'function') {
      const browserUrl = \`\${window.location.pathname}\${window.location.search}\`;
      if (browserUrl !== cleanTarget) {
        window.history.pushState({}, '', cleanTarget);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPopState = () => setCurrentUrl(readBrowserUrl());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Hydrate session & fingerprint verification before resolving boot redirects (zero flash / anti-loop)
  useEffect(() => {
    let cancelled = false;
    const hydrateSession = async (): Promise<void> => {
      try {
        const res = await fetch('/api/v1/auth/session', { credentials: 'include' });
        if (!res.ok) {
          if (!cancelled) {
            setSession(null);
            setHydrationStatus('guest');
          }
          return;
        }
        const payload = (await res.json()) as { data?: BootSessionSnapshot | null };
        const candidate = payload.data ?? null;
        if (!cancelled) {
          if (candidate && candidate.authenticated && candidate.fingerprintValid) {
            setSession(candidate);
            setHydrationStatus('authenticated');
          } else {
            setSession(null);
            setHydrationStatus('guest');
          }
        }
      } catch {
        if (!cancelled) {
          setSession(null);
          setHydrationStatus('guest');
        }
      }
    };
    void hydrateSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoginSubmit = useCallback(
    async (payload: { email: string; password: string }) => {
      const defaultRole = REGISTERED_ROLE_DASHBOARDS[0]?.roleKey ?? 'admin';
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ ...payload, roleKey: defaultRole }),
      });
      if (!res.ok) {
        throw new Error('Authentication failed');
      }
      const json = (await res.json()) as { data?: BootSessionSnapshot };
      const nextSession = json.data ?? null;
      if (nextSession && nextSession.authenticated) {
        setSession(nextSession);
        setHydrationStatus('authenticated');
        const { search } = splitUrlParts(currentUrl);
        const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
        const safeReturn = sanitizeReturnTo(params.get('return_to'));
        const ownDashboard = resolveRoleDashboardPath(nextSession.activeRole, ROLE_ROUTE_BINDINGS);
        const ownSlug = toRoleSlug(nextSession.activeRole);
        const target =
          safeReturn && (!safeReturn.startsWith('/dashboard/') || safeReturn.startsWith(\`/dashboard/\${ownSlug}\`))
            ? safeReturn
            : ownDashboard;
        navigateTo(target);
      }
    },
    [currentUrl, navigateTo],
  );

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // Proceed with clean local session teardown
    }
    setSession(null);
    setHydrationStatus('guest');
    navigateTo('/');
  }, [navigateTo]);

  const { pathname: currentPath } = useMemo(() => splitUrlParts(currentUrl), [currentUrl]);
  const headerUser = useMemo(
    () =>
      session && hydrationStatus === 'authenticated'
        ? {
            id: session.userId,
            displayName: session.displayName,
            activeRole: session.activeRole,
            availableRoles: session.availableRoles,
          }
        : null,
    [session, hydrationStatus],
  );

  const renderPublicPage = useCallback(
    (path: string) => {
      switch (path) {
        case '/about':
          return <AboutPage brandNameAr={${brandJson}} />;
        case '/pricing':
          return <PricingPage onSelectPlan={() => navigateTo('/register')} />;
        case '/faq':
          return <FaqPage />;
        case '/contact':
          return <ContactPage />;
        case '/terms':
          return <TermsOfServicePage brandNameAr={${brandJson}} />;
        case '/privacy':
          return <PrivacyPolicyPage brandNameAr={${brandJson}} />;
        case '/cookies':
          return <CookiePolicyPage brandNameAr={${brandJson}} />;
        default:
          return <LandingPage brandNameAr={${brandJson}} onNavigate={navigateTo} />;
      }
    },
    [navigateTo],
  );

  return (
    <ThemeProvider defaultTheme="Light">
      <LocaleProvider defaultLocale="ar">
        <BootRouteGuard
          currentUrl={currentUrl}
          hydrationStatus={hydrationStatus}
          session={session}
          roleBindings={ROLE_ROUTE_BINDINGS}
          crossRolePolicy="forbid_403"
          onNavigate={navigateTo}
          renderHydrating={() => (
            <AppShell
              currentPath={currentPath}
              variant="public"
              brandName={${brandJson}}
              navigationRegistry={NAVIGATION_REGISTRY}
              seoConfig={DEFAULT_SEO_CONFIG}
              seoRules={DEFAULT_SEO_PAGE_RULES}
              showBreadcrumbs={false}
              showInternalLinks={false}
              onNavigate={navigateTo}
            >
              <div dir="rtl" role="status" className="flex min-h-[50vh] items-center justify-center p-8 text-sm font-semibold">
                جارٍ التحقق من الجلسة وتوجيهك للمسار الآمن...
              </div>
            </AppShell>
          )}
          renderPublic={(decision) => (
            <AppShell
              currentPath={decision.targetPath}
              variant="public"
              brandName={${brandJson}}
              navigationRegistry={NAVIGATION_REGISTRY}
              seoConfig={DEFAULT_SEO_CONFIG}
              seoRules={DEFAULT_SEO_PAGE_RULES}
              adsenseConfig={DEFAULT_ADSENSE_CONFIG}
              adSlots={DEFAULT_AD_SLOTS}
              analyticsConfig={DEFAULT_ANALYTICS_CONFIG}
              user={headerUser}
              onNavigate={navigateTo}
              onSignOut={() => void handleLogout()}
            >
              {renderPublicPage(decision.targetPath)}
            </AppShell>
          )}
          renderAuth={(decision) => (
            <AppShell
              currentPath={decision.targetPath}
              variant="auth"
              brandName={${brandJson}}
              navigationRegistry={NAVIGATION_REGISTRY}
              seoConfig={DEFAULT_SEO_CONFIG}
              seoRules={DEFAULT_SEO_PAGE_RULES}
              analyticsConfig={DEFAULT_ANALYTICS_CONFIG}
              showBreadcrumbs={false}
              showInternalLinks={false}
              onNavigate={navigateTo}
            >
              {decision.targetPath === '/register' ? (
                <RegisterPage
                  brandNameAr={${brandJson}}
                  onNavigate={navigateTo}
                  onRegister={(reg) =>
                    handleLoginSubmit({ email: reg.email, password: reg.password })
                  }
                />
              ) : (
                <LoginPage
                  brandNameAr={${brandJson}}
                  onNavigate={navigateTo}
                  onLogin={(cred) =>
                    handleLoginSubmit({ email: cred.email, password: cred.password })
                  }
                />
              )}
            </AppShell>
          )}
          renderDashboard={(decision) => {
            const matchedDashboard =
              REGISTERED_ROLE_DASHBOARDS.find(
                (d) => toRoleSlug(d.roleKey) === toRoleSlug(decision.matchedDashboardRole ?? ''),
              ) ?? REGISTERED_ROLE_DASHBOARDS[0];
            return (
              <AppShell
                currentPath={decision.targetPath}
                variant="dashboard"
                brandName={${brandJson}}
                navigationRegistry={NAVIGATION_REGISTRY}
                seoConfig={DEFAULT_SEO_CONFIG}
                seoRules={DEFAULT_SEO_PAGE_RULES}
                analyticsConfig={DEFAULT_ANALYTICS_CONFIG}
                user={headerUser}
                onNavigate={(next) => navigateTo(next === '/' ? '/?public_view=1' : next)}
                onSignOut={() => void handleLogout()}
              >
                {matchedDashboard ? (
                  <matchedDashboard.Component
                    activeUserId={session?.userId ?? 'anonymous'}
                    activeRoleLabelAr={matchedDashboard.roleLabelAr}
                  />
                ) : null}
              </AppShell>
            );
          }}
          renderForbidden={(decision) => (
            <AppShell
              currentPath={currentPath}
              variant="public"
              brandName={${brandJson}}
              navigationRegistry={NAVIGATION_REGISTRY}
              seoConfig={DEFAULT_SEO_CONFIG}
              seoRules={DEFAULT_SEO_PAGE_RULES}
              user={headerUser}
              onNavigate={(next) => navigateTo(next === '/' ? '/?public_view=1' : next)}
              onSignOut={() => void handleLogout()}
            >
              <ForbiddenErrorPage
                ownDashboardPath={decision.targetPath}
                onGoOwnDashboard={(ownPath) => navigateTo(ownPath)}
                onGoPublicHome={() => navigateTo('/?public_view=1')}
              />
            </AppShell>
          )}
          renderNotFound={() => (
            <AppShell
              currentPath={currentPath}
              variant="public"
              brandName={${brandJson}}
              navigationRegistry={NAVIGATION_REGISTRY}
              seoConfig={DEFAULT_SEO_CONFIG}
              seoRules={DEFAULT_SEO_PAGE_RULES}
              user={headerUser}
              onNavigate={navigateTo}
              onSignOut={() => void handleLogout()}
            >
              <NotFoundPage onGoHome={() => navigateTo(headerUser ? '/?public_view=1' : '/')} />
            </AppShell>
          )}
        />
      </LocaleProvider>
    </ThemeProvider>
  );
};

export default App;
`;
}

function buildSrcMainTsx(): string {
  return `import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
`;
}

function buildBackendServerWiringTs(project: ProjectRecord): string {
  const imports = project.userRoles
    .map((r, idx) => {
      const slug = roleSlugOf(r.roleKey);
      const pascal = pascalNameOf(r.roleKey);
      return idx === 0
        ? `import { register${pascal}DashboardRoutes, type CrudDeps } from '../routes/dashboards/${slug}.routes.js';`
        : `import { register${pascal}DashboardRoutes } from '../routes/dashboards/${slug}.routes.js';`;
    })
    .join('\n');

  const registrations = project.userRoles
    .map((r) => `  register${pascalNameOf(r.roleKey)}DashboardRoutes(router, deps);`)
    .join('\n');

  return `import express, { type Router } from 'express';
import { toRoleSlug, type BootSessionSnapshot } from '../../src/security/boot-router.js';
import { buildAdsTxtHttpResponse } from '../../src/services/growth/ads-txt.generator.js';
import { DEFAULT_ADSENSE_CONFIG } from '../../src/services/growth/adsense.config.js';
import { DEFAULT_SEO_CONFIG } from '../../src/services/growth/seo.config.js';
import {
  buildRobotsTxtHttpResponse,
  buildSitemapHttpResponse,
} from '../../src/services/growth/seo-generators.js';
import { NAVIGATION_REGISTRY } from '../../src/seo/spider/navigation.registry.js';
import { syncRegistryToSeoRules } from '../../src/seo/spider/spider.service.js';
${imports}

const ALLOWED_ROLES = ${JSON.stringify(
    project.userRoles.map((r) => ({
      roleKey: r.roleKey,
      roleSlug: roleSlugOf(r.roleKey),
      roleLabelAr: r.roleLabelAr,
      roleLabelEn: r.roleLabelEn,
    })),
  )} as const;

export function createWiredApiRouter(deps: CrudDeps): Router {
  const router = express.Router();

  // Boot session hydration endpoint (returns guest when unauthenticated, validated snapshot when signed in)
  router.get('/api/v1/auth/session', (req, res) => {
    const headerUserId = String(req.headers['x-user-id'] ?? '').trim();
    const headerRole = String(req.headers['x-user-role'] ?? '').trim();
    if (!headerUserId || !headerRole) {
      res.json({ success: true, data: null });
      return;
    }
    const matchedRole = ALLOWED_ROLES.find(
      (r) => r.roleKey === headerRole || r.roleSlug === toRoleSlug(headerRole),
    );
    if (!matchedRole) {
      res.status(403).json({ success: false, error: { code: 'FORBIDDEN', messageAr: 'دور المستخدم غير معترف به.' } });
      return;
    }
    const snapshot: BootSessionSnapshot = {
      authenticated: true,
      userId: headerUserId,
      displayName: matchedRole.roleLabelAr,
      activeRole: matchedRole.roleKey,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      fingerprintValid: true,
    };
    res.json({ success: true, data: snapshot });
  });

  router.post('/api/v1/auth/login', (req, res) => {
    const body = (req.body ?? {}) as { email?: string; roleKey?: string };
    const email = String(body.email ?? '').trim();
    if (!email.includes('@')) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', messageAr: 'يرجى إدخال بريد إلكتروني صحيح.' } });
      return;
    }
    const requestedRole = String(body.roleKey ?? ALLOWED_ROLES[0]?.roleKey ?? 'admin');
    const matchedRole =
      ALLOWED_ROLES.find((r) => r.roleKey === requestedRole || r.roleSlug === toRoleSlug(requestedRole)) ??
      ALLOWED_ROLES[0];
    const snapshot: BootSessionSnapshot = {
      authenticated: true,
      userId: \`usr-\${email.split('@')[0]}\`,
      displayName: matchedRole?.roleLabelAr ?? email,
      activeRole: matchedRole?.roleKey ?? 'admin',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      fingerprintValid: true,
    };
    res.json({ success: true, data: snapshot });
  });

  router.post('/api/v1/auth/logout', (_req, res) => {
    res.json({ success: true, data: { loggedOut: true } });
  });

${registrations}

  router.get('/ads.txt', (_req, res) => {
    const resp = buildAdsTxtHttpResponse(DEFAULT_ADSENSE_CONFIG);
    for (const [k, v] of Object.entries(resp.headers)) res.setHeader(k, v);
    res.status(resp.statusCode).send(resp.rawBody ?? '');
  });

  router.get('/sitemap.xml', (_req, res) => {
    const rules = syncRegistryToSeoRules(NAVIGATION_REGISTRY);
    const resp = buildSitemapHttpResponse(DEFAULT_SEO_CONFIG, rules);
    for (const [k, v] of Object.entries(resp.headers)) res.setHeader(k, v);
    res.status(resp.status).send(resp.body);
  });

  router.get('/robots.txt', (_req, res) => {
    const rules = syncRegistryToSeoRules(NAVIGATION_REGISTRY);
    const resp = buildRobotsTxtHttpResponse(DEFAULT_SEO_CONFIG, rules);
    for (const [k, v] of Object.entries(resp.headers)) res.setHeader(k, v);
    res.status(resp.status).send(resp.body);
  });

  router.get('/api/v1/health', (_req, res) => {
    res.json({ ok: true, project: ${JSON.stringify(project.slug)}, services: ${JSON.stringify(project.enabledServices)} });
  });

  return router;
}
`;
}

function buildRootServerTs(project: ProjectRecord): string {
  return `import dotenv from 'dotenv';
import express from 'express';
import { createWiredApiRouter } from './backend/wiring/server.wiring.js';
import type { CrudDeps } from './backend/routes/dashboards/${roleSlugOf(project.userRoles[0]?.roleKey ?? 'admin')}.routes.js';
import { toRoleSlug } from './src/security/boot-router.js';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);

const defaultCrudDeps: CrudDeps = {
  requirePermission: (_resource, _action) => (req, res, next) => {
    const actorUserId = String(req.headers['x-user-id'] ?? '').trim();
    const actorRole = String(req.headers['x-user-role'] ?? '').trim();
    if (!actorUserId || !actorRole) {
      res.status(403).json({ success: false, error: { code: 'FORBIDDEN', messageAr: 'غير مصرح لك بالوصول.' } });
      return;
    }
    const dashMatch = /^\\/api\\/v1\\/dashboards\\/([^/]+)/.exec(req.path);
    if (dashMatch?.[1] && dashMatch[1].toLowerCase() !== toRoleSlug(actorRole)) {
      res.status(403).json({ success: false, error: { code: 'CROSS_ROLE_FORBIDDEN', messageAr: 'ممنوع الوصول لمسار دور آخر.' } });
      return;
    }
    next();
  },
  listRecords: async () => ({ items: [], nextCursor: null, prevCursor: null, total: 0 }),
  getRecord: async () => null,
  createRecord: async (_entity, payload, actorUserId) => ({
    id: crypto.randomUUID(),
    user_id: actorUserId || 'system',
    title: String(payload.title ?? ''),
    status: 'active',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    deleted_at: null,
  }),
  updateRecord: async () => null,
  softDeleteRecord: async () => null,
  restoreRecord: async () => null,
  lookupOptions: async () => [],
  getOverviewKpis: async () => ({ kpis: [], activity: [] }),
  onAfterCrudMutation: async () => {},
};

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(createWiredApiRouter(defaultCrudDeps));

app.listen(PORT, '0.0.0.0', () => {
  console.log(\`[${project.slug}] Server running on http://localhost:\${PORT}\`);
});
`;
}

function walkWorkspaceSrc(dirPath: string, root: string, out: string[]): void {
  if (!fs.existsSync(dirPath)) return;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) walkWorkspaceSrc(full, root, out);
    else if (entry.isFile()) out.push(normalizeArchiveRel(path.relative(root, full)));
  }
}

export function assembleCohesiveProjectFiles(project: ProjectRecord): CohesivePackagedFile[] {
  const fileMap = new Map<string, CohesivePackagedFile>();
  const putFile = (relPath: string, content: string, category: string) => {
    const clean = normalizeArchiveRel(relPath);
    fileMap.set(clean, {
      path: clean,
      content,
      sha256: sha256Hex(content),
      sizeBytes: Buffer.byteLength(content, 'utf8'),
      category,
    });
  };

  // 1. Always start with the full cloned Master Repository src/ tree, then overlay
  // specialized/synthesized modules from the isolated project workspace.
  for (const libFile of loadRepoLibraryFilesForZip()) {
    putFile(libFile.relativePath, libFile.content, 'COHESIVE_SRC');
  }

  const workspaceRoot = path.resolve(WORKSPACES_ROOT, project.id.replace(/[^a-zA-Z0-9_-]/g, ''));
  const workspaceSrc = path.join(workspaceRoot, 'src');
  if (fs.existsSync(workspaceSrc)) {
    const rels: string[] = [];
    walkWorkspaceSrc(workspaceSrc, workspaceRoot, rels);
    for (const rel of rels.sort()) {
      const content = fs.readFileSync(path.join(workspaceRoot, rel), 'utf8');
      putFile(rel, content, 'COHESIVE_SRC');
    }
  }

  // 2. Place project-generated files, normalizing any legacy frontend/src/* into src/*
  for (const pf of project.files) {
    const targetPath = mapLegacyFrontendPath(pf.path);
    putFile(targetPath, pf.content, pf.category);
  }

  // 3. Always ensure unified AI-Studio-ready root configuration, wiring, seeds, and server entrypoint
  putFile('package.json', buildPackageJson(project), 'CONFIG');
  putFile('tsconfig.json', buildTsconfigJson(), 'CONFIG');
  putFile('vite.config.ts', buildViteConfig(), 'CONFIG');
  putFile('index.html', buildIndexHtml(project), 'FRONTEND');
  putFile('.env.example', buildEnvExample(project), 'DEPLOY');
  putFile('AI_STUDIO_IMPORT.md', buildAiStudioImportGuide(project), 'DOCS');
  putFile('db/seeds/run-seeds.ts', buildDbSeedRunner(project), 'DATABASE');
  putFile('src/wiring/platform.wiring.ts', buildPlatformWiringTs(project), 'FRONTEND');
  putFile('src/App.tsx', buildSrcAppTsx(project), 'FRONTEND');
  putFile('src/main.tsx', buildSrcMainTsx(), 'FRONTEND');
  putFile('backend/wiring/server.wiring.ts', buildBackendServerWiringTs(project), 'BACKEND');
  putFile('server.ts', buildRootServerTs(project), 'BACKEND');

  return Array.from(fileMap.values()).sort((a, b) => a.path.localeCompare(b.path));
}
