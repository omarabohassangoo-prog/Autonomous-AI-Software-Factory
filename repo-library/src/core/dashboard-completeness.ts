/**
 * Full-Dashboard Mandate Verifier (Master Repository Core Contract)
 * Enforces that EVERY user role in user_roles[] has a complete, end-to-end,
 * Arabic RTL dashboard with zero TODOs, stubs, placeholders, or "coming soon" screens.
 */

export interface RoleCompletenessInput {
  readonly roleKey: string;
  readonly roleLabelAr: string;
  readonly routesFileContent: string;
  readonly frontendFileContent: string;
  readonly backendFileContent: string;
  readonly rbacRulesCount: number;
}

export interface RoleCompletenessResult {
  readonly roleKey: string;
  readonly roleLabelAr: string;
  readonly passed: boolean;
  readonly hasRoutesFile: boolean;
  readonly hasFrontendComponent: boolean;
  readonly hasBackendApi: boolean;
  readonly hasRbacRules: boolean;
  readonly hasRtlShell: boolean;
  readonly hasCrudPagination: boolean;
  readonly hasSoftDeleteAndAudit: boolean;
  readonly hasStateCoverage: boolean;
  readonly hasSharedServicesWiring: boolean;
  readonly forbiddenPatternsFound: ReadonlyArray<string>;
}

export interface FullDashboardAuditSummary {
  readonly allPassed: boolean;
  readonly totalRoles: number;
  readonly passedRoles: number;
  readonly failedRoles: ReadonlyArray<string>;
  readonly results: ReadonlyArray<RoleCompletenessResult>;
}

export const FORBIDDEN_STUB_PATTERNS: ReadonlyArray<{ readonly label: string; readonly regex: RegExp }> = [
  { label: 'TODO_COMMENT', regex: /\/\/\s*TODO\b/i },
  { label: 'FIXME_COMMENT', regex: /\/\/\s*FIXME\b/i },
  { label: 'COMING_SOON_EN', regex: /\bcoming\s+soon\b/i },
  { label: 'COMING_SOON_AR', regex: /قريباً|تحت\s+الإنشاء/ },
  { label: 'REPEAT_PATTERN_SHORTCUT', regex: /repeat\s+the\s+same\s+pattern|بنفس\s+الطريقة\s+لباقي\s+الأدوار/i },
  { label: 'STUB_PLACEHOLDER', regex: /\b(stub|placeholder\s+screen|not\s+implemented)\b/i },
];

export function evaluateRoleDashboardCompleteness(
  input: RoleCompletenessInput,
): RoleCompletenessResult {
  const combined = [
    input.routesFileContent,
    input.frontendFileContent,
    input.backendFileContent,
  ].join('\n');

  const forbiddenPatternsFound = FORBIDDEN_STUB_PATTERNS.filter((p) => p.regex.test(combined)).map(
    (p) => p.label,
  );

  const hasRoutesFile = input.routesFileContent.trim().length > 80;
  const hasFrontendComponent = input.frontendFileContent.trim().length > 300;
  const hasBackendApi = input.backendFileContent.trim().length > 200;
  const hasRbacRules = input.rbacRulesCount > 0;

  const hasRtlShell =
    input.frontendFileContent.includes('dir="rtl"') &&
    input.frontendFileContent.includes('aside') &&
    input.frontendFileContent.includes('notifications');

  const hasCrudPagination =
    input.frontendFileContent.includes('limit') &&
    input.frontendFileContent.includes('next') &&
    input.frontendFileContent.includes('prev') &&
    input.backendFileContent.includes('limit');

  const hasSoftDeleteAndAudit =
    combined.includes('created_at') &&
    combined.includes('updated_at') &&
    combined.includes('deleted_at') &&
    combined.includes('user_id');

  const hasStateCoverage =
    input.frontendFileContent.includes('loading') &&
    input.frontendFileContent.includes('empty') &&
    input.frontendFileContent.includes('403') &&
    input.frontendFileContent.includes('error');

  const hasSharedServicesWiring =
    combined.includes('/api/v1/files') &&
    combined.includes('/api/v1/messages') &&
    combined.includes('/api/v1/notifications') &&
    combined.includes('/api/v1/print') &&
    combined.includes('/api/v1/reports');

  const passed =
    hasRoutesFile &&
    hasFrontendComponent &&
    hasBackendApi &&
    hasRbacRules &&
    hasRtlShell &&
    hasCrudPagination &&
    hasSoftDeleteAndAudit &&
    hasStateCoverage &&
    hasSharedServicesWiring &&
    forbiddenPatternsFound.length === 0;

  return {
    roleKey: input.roleKey,
    roleLabelAr: input.roleLabelAr,
    passed,
    hasRoutesFile,
    hasFrontendComponent,
    hasBackendApi,
    hasRbacRules,
    hasRtlShell,
    hasCrudPagination,
    hasSoftDeleteAndAudit,
    hasStateCoverage,
    hasSharedServicesWiring,
    forbiddenPatternsFound,
  };
}

export function evaluateAllRoleDashboards(
  inputs: ReadonlyArray<RoleCompletenessInput>,
): FullDashboardAuditSummary {
  if (inputs.length === 0) {
    return {
      allPassed: false,
      totalRoles: 0,
      passedRoles: 0,
      failedRoles: ['NO_ROLES_DEFINED'],
      results: [],
    };
  }

  const results = inputs.map((item) => evaluateRoleDashboardCompleteness(item));
  const passedRoles = results.filter((r) => r.passed).length;
  const failedRoles = results.filter((r) => !r.passed).map((r) => r.roleKey);

  return {
    allPassed: failedRoles.length === 0,
    totalRoles: results.length,
    passedRoles,
    failedRoles,
    results,
  };
}
