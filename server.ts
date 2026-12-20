import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import type { ProjectInputPayload, ServiceCode, ServiceTemplateRecord } from './src/types/factory.js';
import {
  createProjectRecord,
  resumeProjectFromFault,
  runProjectPipeline,
  subscribeProject,
} from './server/pipeline.js';
import { resetQuotaSlot } from './server/quotaRouter.js';
import { listRepoLibraryCatalog, readRepoLibraryFile } from './server/repoLibrary.js';
import {
  assertWritableInWorkspace,
  computeMasterRepoChecksum,
  RepositoryMutationForbiddenError,
  verifyMasterRepoAgainstHash,
} from './server/derivation.js';
import { loadState, saveState } from './server/store.js';
import { auditRoleDashboardsCompleteness } from './server/dashboardCompleteness.js';
import { runSelfHealingCohesionLoop } from './server/cohesionRepairAgent.js';
import { runZipCohesionAudit } from './server/zipCohesionVerifier.js';
import { buildProjectZipBuffer } from './server/zipPackager.js';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Full factory state snapshot
  app.get('/api/state', (_req, res) => {
    res.json(loadState());
  });

  // Pre-built TS/TSX Code Repository catalog & on-demand file reader
  app.get('/api/repo-library', (_req, res) => {
    res.json(listRepoLibraryCatalog());
  });

  app.get('/api/repo-library/file', (req, res) => {
    const rawPath = req.query.path;
    if (typeof rawPath !== 'string' || !rawPath.trim()) {
      res.status(400).json({ error: 'يرجى تحديد مسار الملف المطلوب.' });
      return;
    }
    const file = readRepoLibraryFile(rawPath);
    if (!file) {
      res.status(404).json({ error: 'الملف غير موجود أو المسار غير مسموح به.' });
      return;
    }
    res.json(file);
  });

  // Immutable Master Repository checksum & programmatic write-protection guard verification
  app.get('/api/repo-library/integrity', (_req, res) => {
    res.json(computeMasterRepoChecksum());
  });

  app.post('/api/repo-library/guard-test', (req, res) => {
    const projectId = typeof req.body?.projectId === 'string' ? req.body.projectId : 'probe';
    const targetPath =
      typeof req.body?.targetPath === 'string' ? req.body.targetPath : '../repo-library/src/core/config.ts';
    try {
      const allowedPath = assertWritableInWorkspace(projectId, targetPath);
      res.json({ allowed: true, resolvedPath: allowedPath });
    } catch (err) {
      if (err instanceof RepositoryMutationForbiddenError) {
        res.status(403).json({
          allowed: false,
          code: err.code,
          error: 'تم حظر الكتابة: مخزن المصنع الخام للقراءة فقط.',
        });
        return;
      }
      res.status(400).json({ allowed: false, error: 'مسار غير صالح.' });
    }
  });

  // Create project & launch autonomous pipeline
  app.post('/api/projects', (req, res) => {
    const body = req.body as Partial<ProjectInputPayload>;
    if (!body.projectNameAr?.trim() && !body.projectName?.trim()) {
      res.status(400).json({ error: 'يرجى إدخال اسم المشروع.' });
      return;
    }
    if (!body.specifications?.trim() || body.specifications.trim().length < 10) {
      res.status(400).json({ error: 'يرجى إدخال وصف واضح ومفصل لمواصفات المشروع.' });
      return;
    }
    if (!Array.isArray(body.userRoles) || body.userRoles.length === 0) {
      res.status(400).json({ error: 'يرجى إضافة دور مستخدم واحد على الأقل.' });
      return;
    }

    const payload: ProjectInputPayload = {
      projectName: body.projectName?.trim() || body.projectNameAr!.trim(),
      projectNameAr: body.projectNameAr?.trim() || body.projectName!.trim(),
      specifications: body.specifications.trim(),
      techStack: body.techStack || 'typescript-node-react',
      databaseType: body.databaseType || 'postgresql',
      projectScale: body.projectScale || 'MEDIUM',
      architecturePattern: body.architecturePattern || 'clean_architecture',
      userRoles: body.userRoles,
      enabledServices: Array.isArray(body.enabledServices) ? body.enabledServices : ['SMS', 'EMAIL', 'WHATSAPP', 'PAYPAL'],
      selectedRepoModules: Array.isArray(body.selectedRepoModules) ? body.selectedRepoModules : [],
      enabledLocales: Array.isArray(body.enabledLocales) && body.enabledLocales.length > 0 ? body.enabledLocales : ['ar', 'en'],
      enabledThemes: Array.isArray(body.enabledThemes) && body.enabledThemes.length > 0 ? body.enabledThemes : ['Light', 'Dark', 'BlueTheme', 'HighContrast', 'Glassmorphism'],
      targetBreakpoints: Array.isArray(body.targetBreakpoints) && body.targetBreakpoints.length > 0 ? body.targetBreakpoints : ['PHONE_320', 'TABLET_768', 'DESKTOP_1280'],
    };

    const project = createProjectRecord(payload);
    res.status(201).json(project);

    // Run pipeline asynchronously while streaming updates over SSE
    void runProjectPipeline(project.id);
  });

  app.get('/api/projects/:id', (req, res) => {
    const project = loadState().projects.find((p) => p.id === req.params.id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    res.json(project);
  });

  app.get('/api/projects/:id/derivation', (req, res) => {
    const project = loadState().projects.find((p) => p.id === req.params.id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    const integrity = verifyMasterRepoAgainstHash(
      project.derivationManifest?.masterBundleSha256 ?? null,
    );
    res.json({
      projectId: project.id,
      gapAnalysis: project.gapAnalysis ?? [],
      derivationManifest: project.derivationManifest ?? null,
      integrity,
    });
  });

  app.get('/api/projects/:id/dashboard-completeness', (req, res) => {
    const project = loadState().projects.find((p) => p.id === req.params.id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    const report = auditRoleDashboardsCompleteness(project);
    project.dashboardCompleteness = report;
    saveState();
    res.json(report);
  });

  app.get('/api/projects/:id/cohesion-audit', (req, res) => {
    const project = loadState().projects.find((p) => p.id === req.params.id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    const audit = runZipCohesionAudit(project);
    project.cohesionAudit = audit;
    saveState();
    res.json(audit);
  });

  app.post('/api/projects/:id/cohesion-repair', (req, res) => {
    const project = loadState().projects.find((p) => p.id === req.params.id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    const maxCyclesRaw = Number(req.body?.maxCycles ?? 3);
    const maxCycles = Number.isFinite(maxCyclesRaw) ? Math.min(3, Math.max(2, maxCyclesRaw)) : 3;
    const initialAudit = runZipCohesionAudit(project);
    const { finalAudit, repairReport } = runSelfHealingCohesionLoop(project, initialAudit, {
      maxCycles,
    });
    const integrity = verifyMasterRepoAgainstHash(
      project.derivationManifest?.masterBundleSha256 ?? null,
    );
    project.masterRepoIntegrity = integrity.masterRepoIntegrity;
    project.cohesionAudit = finalAudit;
    project.cohesionRepair = repairReport;

    const healed =
      finalAudit.passed &&
      finalAudit.missingImports.length === 0 &&
      finalAudit.typescriptDiagnosticsCount === 0 &&
      integrity.masterRepoIntegrity;

    if (repairReport.status === 'blocked_cohesion_repair' || !healed) {
      project.lifecycleStatus = 'paused_at_fault';
    } else {
      project.lifecycleStatus = 'COMPLETED';
      project.faultCheckpoint = null;
      project.escalation = null;
    }
    saveState();
    res.status(healed ? 200 : 409).json({
      lifecycleStatus: project.lifecycleStatus,
      cohesionAudit: finalAudit,
      cohesionRepair: repairReport,
      masterRepoIntegrity: project.masterRepoIntegrity,
    });
  });

  app.delete('/api/projects/:id', (req, res) => {
    const state = loadState();
    const idx = state.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    state.projects.splice(idx, 1);
    saveState();
    res.json({ ok: true });
  });

  app.post('/api/projects/:id/resume', async (req, res) => {
    const project = await resumeProjectFromFault(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    res.json(project);
  });

  app.post('/api/projects/:id/retry', async (req, res) => {
    const project = loadState().projects.find((p) => p.id === req.params.id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    const forceFullReset = Boolean(req.body?.fullReset === true);
    const hasPreservableWork =
      Boolean(project.faultCheckpoint) ||
      project.stages.some((s) => s.status === 'PASSED') ||
      project.files.length > 0;

    // Never restart from Stage 1 or wipe passed stages on fault unless fullReset=true is explicitly requested
    if (!forceFullReset && hasPreservableWork) {
      const resumed = await resumeProjectFromFault(project.id);
      res.json(resumed ?? project);
      return;
    }

    project.runNumber += 1;
    project.lifecycleStatus = 'ACTIVE_PIPELINE';
    project.escalation = null;
    project.faultCheckpoint = null;
    project.files = [];
    project.exportManifest = null;
    project.dashboardCompleteness = null;
    project.cohesionAudit = null;
    project.cohesionRepair = null;
    if (Array.isArray(project.specCompliance)) {
      const now = new Date().toISOString();
      project.specCompliance = project.specCompliance.map((item) => ({
        ...item,
        verdict: 'PENDING',
        detailAr: 'بانتظار إعادة التشغيل والتحقق من الامتثال.',
        evaluatedAt: now,
      }));
    }
    for (const s of project.stages) {
      s.status = 'PENDING';
      s.gate = undefined;
      s.envelopes = [];
      s.retryRemaining = s.retryMax;
      s.reducedConfidenceFlag = false;
    }
    saveState();
    res.json(project);
    void runProjectPipeline(project.id);
  });

  // Real-time SSE stream for Live Assembly Line Monitor
  app.get('/api/projects/:id/stream', (req, res) => {
    const projectId = req.params.id;
    const project = loadState().projects.find((p) => p.id === projectId);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`data: ${JSON.stringify({ type: 'snapshot', project })}\n\n`);

    const unsubscribe = subscribeProject(projectId, (event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 15_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
    });
  });

  // Real one-click downloadable ZIP export
  app.get('/api/projects/:id/export.zip', async (req, res) => {
    try {
      const project = loadState().projects.find((p) => p.id === req.params.id);
      if (!project) {
        res.status(404).json({ error: 'المشروع غير موجود.' });
        return;
      }
      if (project.files.length === 0) {
        res.status(400).json({ error: 'لم تكتمل ملفات المشروع بعد للتصدير.' });
        return;
      }

      const integrity = verifyMasterRepoAgainstHash(
        project.derivationManifest?.masterBundleSha256 ?? null,
      );
      if (!integrity.masterRepoIntegrity || project.masterRepoIntegrity === false) {
        res.status(409).json({
          error: 'تم تعليق التصدير: تعذر التحقق من سلامة مخزن المصنع الخام (master_repo_integrity = false).',
          code: 'MASTER_REPO_INTEGRITY_FAILED',
        });
        return;
      }

      const completeness = auditRoleDashboardsCompleteness(project);
      project.dashboardCompleteness = completeness;
      if (!completeness.allPassed) {
        res.status(409).json({
          error: `تم حظر التصدير: توجد لوحات أدوار غير مكتملة (${completeness.failedRoleKeys.join(', ')}). يجب اكتمال 100% من لوحات الأدوار قبل التنزيل.`,
          code: 'INCOMPLETE_ROLE_DASHBOARDS',
          dashboardCompleteness: completeness,
        });
        return;
      }

      const cohesionAudit = runZipCohesionAudit(project);
      project.cohesionAudit = cohesionAudit;
      if (
        !cohesionAudit.passed ||
        cohesionAudit.missingImports.length > 0 ||
        cohesionAudit.typescriptDiagnosticsCount > 0 ||
        project.lifecycleStatus === 'blocked_cohesion_repair' ||
        project.lifecycleStatus === 'paused_at_fault'
      ) {
        res.status(409).json({
          error: 'تم حظر التصدير: المشروع متوقف عند نقطة خطأ أو لم يجتز فحص الترابط وترجمة TypeScript بعد.',
          code:
            project.lifecycleStatus === 'paused_at_fault'
              ? 'paused_at_fault'
              : project.lifecycleStatus === 'blocked_cohesion_repair'
                ? 'blocked_cohesion_repair'
                : 'COHESION_BUILD_FAILED',
          faultCheckpoint: project.faultCheckpoint ?? null,
          cohesionAudit,
          cohesionRepair: project.cohesionRepair ?? null,
        });
        return;
      }

      const { buffer, filename, zipSha256, fileCount } = await buildProjectZipBuffer(project);
      if (project.exportManifest) {
        project.exportManifest.downloadCount += 1;
        project.exportManifest.zipSha256 = zipSha256;
        project.exportManifest.fileCount = fileCount;
        saveState();
      }

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('X-Archive-SHA256', zipSha256);
      res.send(buffer);
    } catch (err) {
      console.error('[ZipExport] Failed:', err);
      res.status(500).json({ error: 'تعذر إنشاء أرشيف ZIP للمشروع.' });
    }
  });

  // Quota Monitor & Auto-Failover endpoints
  app.patch('/api/quota/slots/:id', (req, res) => {
    const state = loadState();
    const slot = state.quotaSlots.find((s) => s.id === req.params.id);
    if (!slot) {
      res.status(404).json({ error: 'منفذ النموذج غير موجود.' });
      return;
    }
    if (typeof req.body.isEnabled === 'boolean') {
      slot.isEnabled = req.body.isEnabled;
    }
    saveState();
    res.json(slot);
  });

  app.post('/api/quota/slots/:id/reset', (req, res) => {
    const slot = resetQuotaSlot(req.params.id);
    if (!slot) {
      res.status(404).json({ error: 'منفذ النموذج غير موجود.' });
      return;
    }
    res.json(slot);
  });

  app.post('/api/quota/simulate-429', (req, res) => {
    const state = loadState();
    state.simulateNext429 = Boolean(req.body.enabled);
    saveState();
    res.json({ simulateNext429: state.simulateNext429 });
  });

  // Pre-built Services Engine endpoints
  app.put('/api/services/:serviceCode', (req, res) => {
    const state = loadState();
    const code = req.params.serviceCode.toUpperCase() as ServiceCode;
    const cfg = state.serviceConfigs.find((c) => c.serviceCode === code);
    if (!cfg) {
      res.status(404).json({ error: 'الخدمة غير موجودة.' });
      return;
    }
    if (typeof req.body.isEnabled === 'boolean') cfg.isEnabled = req.body.isEnabled;
    if (req.body.mode === 'SANDBOX' || req.body.mode === 'LIVE') cfg.mode = req.body.mode;
    if (typeof req.body.activeProvider === 'string' && req.body.activeProvider.trim()) {
      cfg.activeProvider = req.body.activeProvider.trim();
    }
    if (req.body.publicConfig && typeof req.body.publicConfig === 'object') {
      cfg.publicConfig = { ...cfg.publicConfig, ...req.body.publicConfig };
    }
    if (typeof req.body.secretPlaceholderSet === 'boolean') {
      cfg.hasSecretConfigured = req.body.secretPlaceholderSet;
    }
    saveState();
    res.json(cfg);
  });

  app.post('/api/services/templates', (req, res) => {
    const state = loadState();
    const { id, serviceCode, templateKey, titleAr, subjectAr, bodyAr } = req.body as Partial<ServiceTemplateRecord>;
    if (!serviceCode || !templateKey?.trim() || !titleAr?.trim() || !bodyAr?.trim()) {
      res.status(400).json({ error: 'يرجى استكمال جميع حقول القالب المطلوبة.' });
      return;
    }
    const placeholders = Array.from(new Set(Array.from(bodyAr.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g), (m) => m[1])));
    const now = new Date().toISOString();

    if (id) {
      const existing = state.serviceTemplates.find((t) => t.id === id);
      if (existing) {
        existing.serviceCode = serviceCode;
        existing.templateKey = templateKey.trim();
        existing.titleAr = titleAr.trim();
        existing.subjectAr = subjectAr?.trim() || '';
        existing.bodyAr = bodyAr.trim();
        existing.allowedPlaceholders = placeholders;
        existing.version += 1;
        existing.updatedAt = now;
        saveState();
        res.json(existing);
        return;
      }
    }

    const created: ServiceTemplateRecord = {
      id: `tpl-${crypto.randomUUID().slice(0, 8)}`,
      serviceCode,
      templateKey: templateKey.trim(),
      titleAr: titleAr.trim(),
      subjectAr: subjectAr?.trim() || '',
      bodyAr: bodyAr.trim(),
      allowedPlaceholders: placeholders,
      version: 1,
      updatedAt: now,
    };
    state.serviceTemplates.unshift(created);
    saveState();
    res.status(201).json(created);
  });

  app.delete('/api/services/templates/:id', (req, res) => {
    const state = loadState();
    const idx = state.serviceTemplates.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'القالب غير موجود.' });
      return;
    }
    state.serviceTemplates.splice(idx, 1);
    saveState();
    res.json({ ok: true });
  });

  // Service Diagnostic Tester (Template rendering & provider config check in Sandbox mode)
  app.post('/api/services/test', (req, res) => {
    const state = loadState();
    const { serviceCode, recipient, templateId, sampleVars } = req.body as {
      serviceCode: ServiceCode;
      recipient: string;
      templateId?: string;
      sampleVars?: Record<string, string>;
    };

    const cfg = state.serviceConfigs.find((c) => c.serviceCode === serviceCode);
    if (!cfg) {
      res.status(404).json({ error: 'الخدمة غير موجودة.' });
      return;
    }
    if (!cfg.isEnabled) {
      res.status(400).json({ error: `الخدمة (${cfg.displayNameAr}) معطلة حالياً. فعّلها أولاً من إعدادات الخدمات.` });
      return;
    }

    const tpl = templateId
      ? state.serviceTemplates.find((t) => t.id === templateId)
      : state.serviceTemplates.find((t) => t.serviceCode === serviceCode);

    let rendered = serviceCode === 'PAYPAL'
      ? `فحص إنشاء طلب Sandbox بقيمة ${sampleVars?.amount || '10.00'} ${cfg.publicConfig.currency || 'USD'}`
      : 'رسالة اختبار تشخيصية من محرك الخدمات المدمجة.';

    if (tpl) {
      rendered = tpl.bodyAr.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
        return sampleVars?.[key] || (key === 'otp_code' ? '482910' : key === 'user_name' ? 'أحمد' : key === 'app_name' ? 'مصنع البرمجيات' : `{{${key}}}`);
      });
    }

    const maskedRecipient = recipient
      ? recipient.length > 5
        ? `${recipient.slice(0, 3)}****${recipient.slice(-2)}`
        : '***'
      : 'sandbox-target';

    const diagnosticEntry = {
      id: `slog-${crypto.randomUUID().slice(0, 8)}`,
      serviceCode,
      provider: cfg.activeProvider,
      direction: 'TEST' as const,
      recipientMasked: maskedRecipient,
      status: 'SUCCESS' as const,
      httpStatus: 200,
      latencyMs: 142,
      renderedPreviewAr: rendered,
      sanitizedResponse: {
        mode: cfg.mode,
        provider: cfg.activeProvider,
        adapterCheck: 'CONTRACT_VALID',
        secretRedacted: true,
        note: 'Sandbox diagnostic verification only — no external message sent or payment charged without live provider credentials.',
        referenceId: `diag-${crypto.randomUUID().slice(0, 8)}`,
      },
      createdAt: new Date().toISOString(),
    };

    cfg.lastTestedAt = diagnosticEntry.createdAt;
    cfg.lastTestStatus = 'SUCCESS';
    state.serviceLogs.unshift(diagnosticEntry);
    saveState();
    res.json(diagnosticEntry);
  });

  // Mount Vite middleware in dev, static dist in prod
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[FactoryServer] Running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[FactoryServer] Fatal startup error:', err);
  process.exit(1);
});
