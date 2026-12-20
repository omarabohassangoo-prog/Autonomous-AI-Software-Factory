export type ProjectScale = 'SMALL' | 'MEDIUM' | 'LARGE' | 'ENTERPRISE_GIANT';

export type ProjectLifecycle =
  | 'DRAFT'
  | 'ACTIVE_PIPELINE'
  | 'PAUSED_QUOTA_WAIT'
  | 'ESCALATED_HITL'
  | 'paused_at_fault'
  | 'blocked_cohesion_repair'
  | 'COMPLETED'
  | 'FAILED';

export type StageId =
  | 'S0_INTAKE'
  | 'S1_PLANNING'
  | 'S2_ARCHITECTURE'
  | 'S3_REPO_COMPOSE'
  | 'S4A_BACKEND'
  | 'S4B_FRONTEND'
  | 'S5_SECURITY'
  | 'S6_QA_TESTING'
  | 'S7_PACKAGING';

export type TaskStatus =
  | 'PENDING'
  | 'QUEUED'
  | 'RUNNING'
  | 'CHECKPOINTED'
  | 'FAILOVER_RESUMING'
  | 'PAUSED_QUOTA_WAIT'
  | 'RETRYING'
  | 'PASSED'
  | 'FAILED_RETRYABLE'
  | 'FAILED_FATAL'
  | 'ESCALATED_HITL';

export type DataScope = 'ALL' | 'TEAM' | 'ASSIGNED' | 'LINKED' | 'OWN' | 'NONE';
export type RbacAction = 'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'EXPORT';
export type ServiceCode = 'SMS' | 'EMAIL' | 'WHATSAPP' | 'PAYPAL';
export type BreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export type AnnexSpecCode =
  | 'SPEC_01_PUBLIC_SEO'
  | 'SPEC_02_AUTH_LEGAL'
  | 'SPEC_03_SESSION_FINGERPRINT_COOKIES'
  | 'SPEC_04_BACKEND_LOGIC'
  | 'SPEC_05_API_CONTRACT'
  | 'SPEC_06_FRONTEND_SHELL_SPIDER'
  | 'SPEC_07_PERFORMANCE'
  | 'SPEC_08_SECURITY_HARDENING'
  | 'SPEC_09_UX_LOCALES_THEMES_BREAKPOINTS'
  | 'SPEC_10_FILES_VAULT_PROTECTION'
  | 'SPEC_11_CRUD_LOOKUP_OWNERSHIP'
  | 'SPEC_12_NOTIFICATIONS_BENEFICIARY_HOOKS'
  | 'SPEC_13_PRINTING_REPORTING'
  | 'SPEC_14_FULL_ROLE_DASHBOARDS'
  | 'SPEC_15_COHESIVE_ZIP_PACKAGING'
  | 'SPEC_16_BOOT_ROUTING_ROLE_REDIRECT';

export type ThemeVariant = 'Light' | 'Dark' | 'BlueTheme' | 'HighContrast' | 'Glassmorphism';
export type BreakpointTarget = 'PHONE_320' | 'TABLET_768' | 'DESKTOP_1280';

export interface RepositorySpecRecord {
  specCode: AnnexSpecCode;
  sortOrder: number;
  version: string;
  titleEn: string;
  titleAr: string;
  summaryAr: string;
  owningAgents: string[];
  isMandatory: boolean;
  specSha256: string;
  contractJson: Record<string, unknown>;
  validationRules: string[];
}

export interface SpecComplianceItem {
  specCode: AnnexSpecCode;
  titleAr: string;
  verdict: 'PASS' | 'WARN' | 'FAIL' | 'PENDING';
  checkedByAgent: string;
  detailAr: string;
  evaluatedAt: string;
}

export interface UserRoleInput {
  roleKey: string;
  roleLabelAr: string;
  roleLabelEn: string;
  dataScope: Exclude<DataScope, 'NONE'>;
  templateType: 'ADMIN' | 'CLIENT' | 'EXTENSIBLE';
  hierarchyLevel: number;
}

export interface ProjectInputPayload {
  projectName: string;
  projectNameAr: string;
  specifications: string;
  techStack: string;
  databaseType: string;
  projectScale: ProjectScale;
  architecturePattern: string;
  userRoles: UserRoleInput[];
  enabledServices: ServiceCode[];
  selectedRepoModules: string[];
  enabledLocales?: string[];
  enabledThemes?: ThemeVariant[];
  targetBreakpoints?: BreakpointTarget[];
}

export interface ArtifactRef {
  artifact_id: string;
  kind: string;
  uri: string;
  sha256: string;
  size_bytes: number;
  mime_type: string;
  role: 'INPUT' | 'OUTPUT' | 'REFERENCE';
  locked: boolean;
}

export interface AgentErrorContext {
  error_code: string;
  category: string;
  severity: 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  summary_en: string;
  summary_ar: string;
  owner_agent: string;
  raw_provider_status: number | null;
  defects: Array<{
    defect_id: string;
    rule_id: string;
    spec_id: string | null;
    file_path: string;
    line: number | null;
    message_en: string;
    remediation_hint: string;
  }>;
}

export interface AgentMessageEnvelope {
  schema_version: '1.1.0';
  task_id: string;
  project_id: string;
  run_id: string;
  correlation_id: string;
  idempotency_key: string;
  stage: StageId;
  direction: 'DISPATCH' | 'RESULT' | 'DEFECT_ROUTE' | 'ESCALATION';
  producer_agent: string;
  consumer_agent: string;
  status: TaskStatus;
  contract_lock_hash: string | null;
  spec_annex_lock_hash: string;
  annex_specs_applied: AnnexSpecCode[];
  retry_budget: {
    max_attempts: number;
    used_attempts: number;
    remaining: number;
    failover_hops_used: number;
    max_failover_hops: number;
    backoff_seconds: number;
  };
  artifacts: ArtifactRef[];
  error_context: AgentErrorContext | null;
  checkpoint_ref: {
    checkpoint_id: string;
    cursor_step: string;
    completed_units: number;
    pending_units: number;
    state_uri: string;
  } | null;
  llm_execution_meta: {
    provider: string;
    model: string;
    key_slot_alias: string;
    tier: number;
    failover_occurred: boolean;
    tokens_in: number;
    tokens_out: number;
    latency_ms: number;
  } | null;
  created_at: string;
}

export interface QualityGateCheck {
  code: string;
  labelAr: string;
  passed: boolean;
  detail: string;
}

export interface QualityGateEvaluation {
  gateCode: string;
  verdict: 'PASS' | 'FAIL' | 'WARN_REVIEW';
  checks: QualityGateCheck[];
  evaluatedAt: string;
}

export interface PipelineStageState {
  stageId: StageId;
  stageOrder: number;
  displayNameAr: string;
  ownerAgent: string;
  parallelGroup?: string;
  status: TaskStatus;
  retryRemaining: number;
  retryMax: number;
  reducedConfidenceFlag: boolean;
  summaryAr: string;
  modelUsed?: string;
  tierUsed?: number;
  latencyMs?: number;
  startedAt?: string;
  completedAt?: string;
  gate?: QualityGateEvaluation;
  envelopes: AgentMessageEnvelope[];
}

export interface GeneratedFileRecord {
  path: string;
  mimeType: string;
  category: 'BACKEND' | 'FRONTEND' | 'DATABASE' | 'SERVICES' | 'DOCS' | 'TESTS' | 'DEPLOY';
  content: string;
  sha256: string;
  sizeBytes: number;
}

export interface RbacMatrixRow {
  roleKey: string;
  roleLabelAr: string;
  resourceKey: string;
  resourceLabelAr: string;
  actions: Record<RbacAction, { allowed: boolean; scope: DataScope }>;
}

export interface RoleDashboardSpec {
  roleKey: string;
  roleLabelAr: string;
  routePath: string;
  templateType: 'ADMIN' | 'CLIENT' | 'EXTENSIBLE';
  layoutVariant: 'SIDEBAR_RTL' | 'COMPACT_TABLET_RTL' | 'FIELD_MOBILE_RTL';
  sidebarItems: Array<{ labelAr: string; route: string; permission: string }>;
  kpis: Array<{ titleAr: string; metricKey: string }>;
}

export type GapClassification =
  | 'REUSED_FROM_REPO'
  | 'MODIFIED_IN_DERIVATION'
  | 'NEW_TO_GENERATE';

export interface GapAnalysisItem {
  moduleKey: string;
  labelAr: string;
  classification: GapClassification;
  sourceRef: string;
  reasonAr: string;
}

export interface DerivationManifestSummary {
  sourceRepoVersion: string;
  workspacePath: string;
  masterBundleSha256: string;
  verifiedSha256: string;
  masterRepoIntegrity: boolean;
  clonedCount: number;
  customizedCount: number;
  generatedMissingCount: number;
  createdAt: string;
}

export interface RoleDashboardCompletenessItem {
  roleKey: string;
  roleLabelAr: string;
  routePath: string;
  passed: boolean;
  hasRoutesFile: boolean;
  hasFrontendComponent: boolean;
  hasBackendApi: boolean;
  hasRbacRules: boolean;
  hasRtlAndShell: boolean;
  hasCrudPagination: boolean;
  hasSoftDeleteAndAudit: boolean;
  hasStateCoverage: boolean;
  hasSharedServices: boolean;
  forbiddenPatternsFound: string[];
}

export interface DashboardCompletenessReport {
  allPassed: boolean;
  totalRoles: number;
  passedRoles: number;
  failedRoleKeys: string[];
  checkedAt: string;
  roles: RoleDashboardCompletenessItem[];
}

export interface CohesionAuditCheck {
  code: string;
  labelAr: string;
  passed: boolean;
  detail: string;
}

export interface CohesionAuditReport {
  passed: boolean;
  checkedAt: string;
  totalPackagedFiles: number;
  typescriptDiagnosticsCount: number;
  typescriptErrors: string[];
  missingImports: string[];
  circularDependencies: string[];
  masterRepoLeftoverRefs: string[];
  missingRequiredConfigs: string[];
  checks: CohesionAuditCheck[];
}

export interface CohesionRepairAction {
  strategy: 'PATH_RECONCILIATION' | 'SCOPED_MODULE_SYNTHESIS' | 'CONTRACT_ALIGNMENT';
  sourceFile: string;
  targetPath: string;
  symbols: string[];
  detailAr: string;
}

export interface CohesionRepairCycleRecord {
  cycle: number;
  extractedMissingImportsCount: number;
  extractedTscErrorsCount: number;
  extractedCircularCount: number;
  actionsApplied: CohesionRepairAction[];
  postRepairAuditPassed: boolean;
  remainingMissingImportsCount: number;
  remainingTscErrorsCount: number;
  executedAt: string;
}

export interface CohesionRepairRemainingIssue {
  kind: 'MISSING_IMPORT' | 'TYPESCRIPT_ERROR' | 'CIRCULAR_DEPENDENCY' | 'MASTER_REF' | 'CONFIG';
  file: string;
  symbol: string;
  code: string;
  message: string;
}

export interface CohesionRepairReport {
  triggered: boolean;
  status: 'NOT_NEEDED' | 'HEALED' | 'blocked_cohesion_repair';
  maxCycles: number;
  cyclesAttempted: number;
  masterRepoUntouched: boolean;
  preservedPassingGates: string[];
  cycles: CohesionRepairCycleRecord[];
  remainingIssues: CohesionRepairRemainingIssue[];
  summaryAr: string;
  completedAt: string;
}

export interface FaultCheckpoint {
  checkpointId: string;
  stage: StageId;
  taskId: string;
  targetFile: string | null;
  errorCode: string;
  diagnostics: string[];
  retryAttemptsUsed: number;
  maxRetryAttempts: number;
  preservedStages: StageId[];
  createdAt: string;
}

export interface SurgicalResumeRecord {
  resumedAt: string;
  fromStage: StageId;
  errorCode: string;
  targetFilesTouched: string[];
  repairedGateCode: string;
  resolved: boolean;
  summaryAr: string;
}

export interface ProjectRecord {
  id: string;
  slug: string;
  projectName: string;
  projectNameAr: string;
  specifications: string;
  techStack: string;
  databaseType: string;
  projectScale: ProjectScale;
  architecturePattern: string;
  userRoles: UserRoleInput[];
  enabledServices: ServiceCode[];
  selectedRepoModules: string[];
  enabledLocales: string[];
  enabledThemes: ThemeVariant[];
  targetBreakpoints: BreakpointTarget[];
  annexBundleVersion: string;
  specAnnexLockHash: string;
  specCompliance: SpecComplianceItem[];
  gapAnalysis?: GapAnalysisItem[];
  derivationManifest?: DerivationManifestSummary | null;
  masterRepoIntegrity?: boolean;
  dashboardCompleteness?: DashboardCompletenessReport | null;
  cohesionAudit?: CohesionAuditReport | null;
  cohesionRepair?: CohesionRepairReport | null;
  faultCheckpoint?: FaultCheckpoint | null;
  resumeHistory?: SurgicalResumeRecord[];
  checkpointEntities?: Array<{
    key: string;
    labelAr: string;
    descriptionEn: string;
    coreFields: string[];
  }>;
  lifecycleStatus: ProjectLifecycle;
  currentVersion: string;
  contractLockHash: string | null;
  runNumber: number;
  stages: PipelineStageState[];
  files: GeneratedFileRecord[];
  rbacMatrix: RbacMatrixRow[];
  dashboards: RoleDashboardSpec[];
  logs: Array<{
    id: string;
    timestamp: string;
    level: 'INFO' | 'SUCCESS' | 'WARN' | 'ERROR';
    stageId?: StageId;
    messageAr: string;
    technicalRef?: string;
  }>;
  exportManifest: {
    zipFilename: string;
    zipSha256: string;
    fileCount: number;
    totalBytes: number;
    readyAt: string;
    downloadCount: number;
    annexSpecsVerified: boolean;
  } | null;
  escalation: {
    id: string;
    stageId: StageId;
    reasonCode: string;
    summaryAr: string;
    technicalDetail: string;
    status: 'OPEN' | 'RESOLVED';
    createdAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface QuotaSlot {
  id: string;
  keySlotAlias: string;
  provider: string;
  model: string;
  tier: 1 | 2 | 3 | 4;
  labelAr: string;
  isLiveBackend: boolean;
  isFreeTier: boolean;
  rpmLimit: number;
  rpmUsed: number;
  tpmLimit: number;
  tpmUsed: number;
  rpdLimit: number;
  rpdUsed: number;
  breakerState: BreakerState;
  consecutiveFailures: number;
  cooldownUntil: string | null;
  isEnabled: boolean;
}

export interface FailoverEvent {
  id: string;
  projectId: string;
  projectNameAr: string;
  stageId: StageId;
  agentId: string;
  triggerCode: string;
  fromSlotAlias: string;
  fromModel: string;
  toSlotAlias: string;
  toModel: string;
  checkpointId: string;
  unitsPreserved: number;
  unitsRemaining: number;
  contractIntact: boolean;
  specAnnexLockIntact: boolean;
  downtimeMs: number;
  uiMessageAr: string;
  occurredAt: string;
}

export interface RepoModuleCatalogItem {
  moduleKey: string;
  category:
    | 'PUBLIC_PAGES'
    | 'AUTH_PAGES'
    | 'ADMIN_DASHBOARD'
    | 'CLIENT_DASHBOARD'
    | 'SHARED_USER_DASHBOARD'
    | 'EXTENSIBLE_ROLE_TPL'
    | 'FILES_VAULT'
    | 'CRUD_ENGINE'
    | 'NOTIFICATIONS_ENGINE'
    | 'PRINT_REPORT_ENGINE';
  categoryLabelAr: string;
  displayNameAr: string;
  descriptionAr: string;
  version: string;
  supportedStacks: string[];
  pagesAr: string[];
  placeholders: string[];
  rtlCompliant: boolean;
  mandatory: boolean;
}

export interface ServiceConfigRecord {
  serviceCode: ServiceCode;
  displayNameAr: string;
  descriptionAr: string;
  isEnabled: boolean;
  mode: 'SANDBOX' | 'LIVE';
  activeProvider: string;
  supportedProviders: string[];
  publicConfig: Record<string, string>;
  hasSecretConfigured: boolean;
  lastTestedAt: string | null;
  lastTestStatus: 'SUCCESS' | 'FAILED' | 'UNTESTED';
}

export interface ServiceTemplateRecord {
  id: string;
  serviceCode: Exclude<ServiceCode, 'PAYPAL'>;
  templateKey: string;
  titleAr: string;
  subjectAr: string;
  bodyAr: string;
  allowedPlaceholders: string[];
  version: number;
  updatedAt: string;
}

export interface ServiceLogEntry {
  id: string;
  serviceCode: ServiceCode;
  provider: string;
  direction: 'TEST' | 'OUTBOUND' | 'WEBHOOK';
  recipientMasked: string;
  status: 'SUCCESS' | 'FAILED';
  httpStatus: number;
  latencyMs: number;
  renderedPreviewAr: string;
  sanitizedResponse: Record<string, unknown>;
  createdAt: string;
}

export interface RolePreset {
  presetKey: string;
  labelAr: string;
  sampleProjectNameAr: string;
  sampleProjectNameEn: string;
  sampleSpecsAr: string;
  roles: UserRoleInput[];
}

export interface FactoryStateSnapshot {
  projects: ProjectRecord[];
  quotaSlots: QuotaSlot[];
  failoverEvents: FailoverEvent[];
  repoCatalog: RepoModuleCatalogItem[];
  repositorySpecs: RepositorySpecRecord[];
  annexBundleVersion: string;
  annexBundleSha256: string;
  serviceConfigs: ServiceConfigRecord[];
  serviceTemplates: ServiceTemplateRecord[];
  serviceLogs: ServiceLogEntry[];
  rolePresets: RolePreset[];
  simulateNext429: boolean;
}
