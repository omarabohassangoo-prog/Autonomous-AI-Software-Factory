import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
} from 'lucide-react';
import type { ProjectRecord, StageId } from '../types/factory';
import {
  formatBytes,
  formatDateTimeAr,
  LIFECYCLE_LABELS_AR,
  SCOPE_LABELS_AR,
  statusSurfaceTone,
  statusTextTone,
  TASK_STATUS_LABELS_AR,
} from '../lib/format';

interface LivePipelineViewProps {
  project: ProjectRecord;
  onProjectUpdate: (updated: ProjectRecord) => void;
  onRetryProject: (projectId: string) => Promise<void>;
  onBack: () => void;
}

type InspectorTab = 'overview' | 'derivation' | 'compliance' | 'rbac' | 'dashboards' | 'files' | 'json' | 'logs';

export function LivePipelineView({
  project,
  onProjectUpdate,
  onRetryProject,
  onBack,
}: LivePipelineViewProps) {
  const [selectedStageId, setSelectedStageId] = useState<StageId>(
    project.stages.find((s) => s.status === 'RUNNING')?.stageId ??
      project.stages.find((s) => s.status === 'ESCALATED_HITL')?.stageId ??
      project.stages[0]?.stageId ??
      'S0_INTAKE',
  );
  const [activeTab, setActiveTab] = useState<InspectorTab>('overview');
  const [selectedFilePath, setSelectedFilePath] = useState<string>(project.files[0]?.path ?? '');
  const [copiedHash, setCopiedHash] = useState<'contract' | 'annex' | null>(null);

  // Connect live SSE stream while pipeline is active or mounted
  useEffect(() => {
    const es = new EventSource(`/api/projects/${project.id}/stream`);
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as { project?: ProjectRecord };
        if (parsed.project) {
          onProjectUpdate(parsed.project);
        }
      } catch {
        // Ignore malformed SSE frames
      }
    };
    return () => {
      es.close();
    };
  }, [project.id, onProjectUpdate]);

  useEffect(() => {
    if (!selectedFilePath && project.files.length > 0) {
      setSelectedFilePath(project.files[0].path);
    }
  }, [project.files, selectedFilePath]);

  const selectedStage =
    project.stages.find((s) => s.stageId === selectedStageId) ?? project.stages[0];
  const passedCount = project.stages.filter((s) => s.status === 'PASSED').length;
  const progressPct = Math.round((passedCount / project.stages.length) * 100);
  const activeFile = project.files.find((f) => f.path === selectedFilePath) ?? project.files[0];

  const copyHash = (kind: 'contract' | 'annex', value: string | null) => {
    if (!value) return;
    void navigator.clipboard.writeText(value);
    setCopiedHash(kind);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const passedComplianceCount = (project.specCompliance ?? []).filter((c) => c.verdict === 'PASS').length;
  const totalComplianceCount = (project.specCompliance ?? []).length || 14;
  const integrityVerified = project.masterRepoIntegrity !== false;
  const dashboardsComplete = project.dashboardCompleteness ? project.dashboardCompleteness.allPassed : true;
  const exportAllowed = integrityVerified && dashboardsComplete;

  return (
    <div className="space-y-6">
      {/* Header strip */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <ArrowRight className="h-4 w-4" />
              <span>المشاريع</span>
            </button>
            <span className="text-slate-300">/</span>
            <span className={`text-xs font-semibold ${statusTextTone(project.lifecycleStatus)}`}>
              {LIFECYCLE_LABELS_AR[project.lifecycleStatus]}
            </span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">{project.projectNameAr}</h2>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <bdi dir="ltr" className="font-code">
              {project.techStack} / {project.databaseType}
            </bdi>
            <span>·</span>
            <span className="tabular-nums">تشغيل رقم {project.runNumber}</span>
            <span>·</span>
            <span className="tabular-nums">تقدم {progressPct}%</span>
            {project.contractLockHash && (
              <>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => copyHash('contract', project.contractLockHash)}
                  className="inline-flex items-center gap-1 font-code text-indigo-700 hover:underline"
                >
                  <Copy className="h-3 w-3" />
                  <span>
                    {copiedHash === 'contract'
                      ? 'تم نسخ بصمة العقد'
                      : `contract: ${project.contractLockHash.slice(0, 14)}...`}
                  </span>
                </button>
              </>
            )}
            {project.specAnnexLockHash && (
              <>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => copyHash('annex', project.specAnnexLockHash)}
                  className="inline-flex items-center gap-1 font-code text-emerald-700 hover:underline"
                >
                  <Copy className="h-3 w-3" />
                  <span>
                    {copiedHash === 'annex'
                      ? 'تم نسخ بصمة الملحق'
                      : `annex: ${project.specAnnexLockHash.slice(0, 14)}...`}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {project.lifecycleStatus === 'COMPLETED' && exportAllowed && (
            <a
              href={`/api/projects/${project.id}/export.zip`}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
            >
              <Download className="h-4 w-4" />
              <span>تنزيل المشروع بصيغة ZIP</span>
            </a>
          )}
          {project.lifecycleStatus === 'COMPLETED' && !integrityVerified && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800">
              <AlertTriangle className="h-4 w-4" />
              <span>التنزيل موقوف: فشل التحقق من سلامة المخزن الخام</span>
            </span>
          )}
          {project.lifecycleStatus === 'COMPLETED' && integrityVerified && !dashboardsComplete && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900">
              <AlertTriangle className="h-4 w-4" />
              <span>
                التنزيل محظور: لوحات أدوار غير مكتملة ({project.dashboardCompleteness?.passedRoles ?? 0}/{project.dashboardCompleteness?.totalRoles ?? project.userRoles.length})
              </span>
            </span>
          )}
          {project.lifecycleStatus !== 'ACTIVE_PIPELINE' && (
            <button
              type="button"
              onClick={() => void onRetryProject(project.id)}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              <span>إعادة تشغيل خط الإنتاج</span>
            </button>
          )}
        </div>
      </div>

      {/* Prominent completion banner */}
      {project.lifecycleStatus === 'COMPLETED' && project.exportManifest && (
        <div className="flex flex-col gap-3 border border-emerald-200 bg-emerald-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <p className="text-sm font-bold text-emerald-950">
                اكتملت جميع مراحل البناء واجتاز المشروع كافة بوابات الجودة والأمان
              </p>
              <p className="mt-0.5 text-xs text-emerald-800 tabular-nums">
                <bdi dir="ltr" className="font-code">{project.exportManifest.zipFilename}</bdi> ·{' '}
                {project.exportManifest.fileCount} ملفاً · {formatBytes(project.exportManifest.totalBytes)}
                {project.exportManifest.annexSpecsVerified
                  ? ` · امتثال الملحق (${passedComplianceCount}/${totalComplianceCount})`
                  : ''}
                {project.dashboardCompleteness
                  ? ` · لوحات الأدوار (${project.dashboardCompleteness.passedRoles}/${project.dashboardCompleteness.totalRoles})`
                  : ''}
              </p>
            </div>
          </div>
          {exportAllowed ? (
            <a
              href={`/api/projects/${project.id}/export.zip`}
              className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تنزيل المشروع بصيغة ZIP</span>
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>التنزيل محظور لحين استكمال الفحص</span>
            </span>
          )}
        </div>
      )}

      {/* Escalation banner */}
      {project.escalation && project.escalation.status === 'OPEN' && (
        <div className="flex flex-col gap-3 border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-rose-950">تصعيد للمراجعة البشرية</p>
              <p className="text-sm text-rose-900">{project.escalation.summaryAr}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onRetryProject(project.id)}
            className="shrink-0 whitespace-nowrap rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* RTL Pipeline Rail (S0 -> S7) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>مسار خط الإنتاج (انقر على أي مرحلة لفحص المخرجات وعقد JSON)</span>
          <span className="tabular-nums">{passedCount} / {project.stages.length} مراحل مكتملة</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-9">
          {project.stages.map((stage) => {
            const isSelected = stage.stageId === selectedStage.stageId;
            return (
              <button
                key={stage.stageId}
                type="button"
                onClick={() => setSelectedStageId(stage.stageId)}
                className={`flex flex-col justify-between border p-3 text-start transition-colors ${statusSurfaceTone(stage.status)} ${
                  isSelected ? 'ring-2 ring-indigo-600 ring-offset-1' : 'hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-code text-[11px] font-semibold opacity-80">
                    {stage.stageId.split('_')[0]}
                  </span>
                  {stage.reducedConfidenceFlag && (
                    <span className="text-[10px] font-semibold text-amber-800">بديل</span>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-semibold leading-5">{stage.displayNameAr}</p>
                <p className="mt-1.5 text-[11px] opacity-80">{TASK_STATUS_LABELS_AR[stage.status]}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inspector Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
        {(
          [
            { id: 'overview', label: 'نظرة عامة على المرحلة' },
            { id: 'derivation', label: `الاشتقاق والفجوات (${(project.gapAnalysis ?? []).length})` },
            { id: 'compliance', label: `امتثال المواصفات (${passedComplianceCount}/${totalComplianceCount})` },
            { id: 'rbac', label: `مصفوفة الصلاحيات (${project.rbacMatrix.length})` },
            { id: 'dashboards', label: `لوحات الأدوار (${project.dashboards.length})` },
            { id: 'files', label: `الملفات المولّدة (${project.files.length})` },
            { id: 'json', label: 'عقد التواصل JSON' },
            { id: 'logs', label: `السجل المباشر (${project.logs.length})` },
          ] as Array<{ id: InspectorTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-white text-indigo-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Inspector Content */}
      <div className="border border-slate-200 bg-white">
        {activeTab === 'overview' && (
          <div className="space-y-5 p-6">
            <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedStage.displayNameAr}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  الوكيل المسؤول: <bdi dir="ltr" className="font-code">{selectedStage.ownerAgent}</bdi>
                  {selectedStage.modelUsed ? (
                    <>
                      {' '}· النموذج: <bdi dir="ltr" className="font-code">{selectedStage.modelUsed}</bdi>
                    </>
                  ) : null}
                  {selectedStage.latencyMs ? (
                    <> · الزمن: <span className="tabular-nums">{selectedStage.latencyMs} ms</span></>
                  ) : null}
                </p>
              </div>
              <span className={`text-sm font-semibold ${statusTextTone(selectedStage.status)}`}>
                {TASK_STATUS_LABELS_AR[selectedStage.status]}
              </span>
            </div>

            <p className="text-sm leading-7 text-slate-700">{selectedStage.summaryAr}</p>

            {selectedStage.gate && (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">
                    نتائج بوابة الجودة (<bdi dir="ltr" className="font-code">{selectedStage.gate.gateCode}</bdi>)
                  </h4>
                  <span className={selectedStage.gate.verdict === 'PASS' ? 'text-xs font-bold text-emerald-700' : 'text-xs font-bold text-amber-700'}>
                    {selectedStage.gate.verdict}
                  </span>
                </div>
                <div className="divide-y divide-slate-200 border border-slate-200">
                  {selectedStage.gate.checks.map((chk) => (
                    <div key={chk.code} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                      <span className="font-medium text-slate-800">{chk.labelAr}</span>
                      <div className="flex items-center gap-3 text-xs">
                        <bdi dir="ltr" className="font-code text-slate-500">{chk.detail}</bdi>
                        <span className={chk.passed ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>
                          {chk.passed ? 'ناجح' : 'تنبيه'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'derivation' && (
          <div className="space-y-5 p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">سلامة المخزن الخام</p>
                <p className={`mt-1 text-sm font-bold ${integrityVerified ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {integrityVerified ? 'سليم وغير معدّل (Read-Only)' : 'فشل التحقق'}
                </p>
              </div>
              <div className="border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">إصدار المخزن المرجعي</p>
                <p dir="ltr" className="mt-1 text-end font-code text-sm font-bold text-slate-900">
                  {project.derivationManifest?.sourceRepoVersion ?? 'v1.1.0'}
                </p>
              </div>
              <div className="border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">ملفات مستنسخة / مخصصة</p>
                <p className="mt-1 text-sm font-bold tabular-nums text-slate-900">
                  {project.derivationManifest?.clonedCount ?? 0} / {project.derivationManifest?.customizedCount ?? 0}
                </p>
              </div>
              <div className="border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">فجوات مولّدة خصيصًا</p>
                <p className="mt-1 text-sm font-bold tabular-nums text-indigo-700">
                  {project.derivationManifest?.generatedMissingCount ?? (project.gapAnalysis ?? []).filter((g) => g.classification === 'NEW_TO_GENERATE').length}
                </p>
              </div>
            </div>

            {project.derivationManifest && (
              <div className="flex flex-wrap items-center justify-between gap-2 border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
                <span>
                  مسار النسخة المشتقة:{' '}
                  <bdi dir="ltr" className="font-code text-slate-900">
                    {project.derivationManifest.workspacePath}
                  </bdi>
                </span>
                <bdi dir="ltr" className="font-code text-[11px] text-emerald-700">
                  SHA-256: {project.derivationManifest.masterBundleSha256.slice(0, 22)}...
                </bdi>
              </div>
            )}

            {(project.gapAnalysis ?? []).length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                سيظهر تقرير تحليل الفجوات والاشتقاق فور اكتمال مرحلة التخطيط (S1).
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200">
                <table className="w-full min-w-[700px] border-collapse text-start text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                      <th className="px-4 py-3 text-start">الوحدة</th>
                      <th className="px-4 py-3 text-start">التصنيف</th>
                      <th className="px-4 py-3 text-start">المسار</th>
                      <th className="px-4 py-3 text-start">السبب</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(project.gapAnalysis ?? []).map((item) => (
                      <tr key={item.moduleKey} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{item.labelAr}</p>
                          <p dir="ltr" className="font-code text-[10px] text-slate-500">{item.moduleKey}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-bold">
                          <span
                            className={
                              item.classification === 'REUSED_FROM_REPO'
                                ? 'text-emerald-700'
                                : item.classification === 'MODIFIED_IN_DERIVATION'
                                  ? 'text-amber-700'
                                  : 'text-indigo-700'
                            }
                          >
                            {item.classification === 'REUSED_FROM_REPO'
                              ? 'مُعاد استخدامه'
                              : item.classification === 'MODIFIED_IN_DERIVATION'
                                ? 'معدّل بالاشتقاق'
                                : 'جديد للفجوات'}
                          </span>
                        </td>
                        <td dir="ltr" className="px-4 py-3 font-code text-[11px] text-slate-600">
                          {item.sourceRef}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{item.reasonAr}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'compliance' && (
          <div className="space-y-4 p-6">
            <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  تقرير امتثال ملحق المواصفات الإلزامية ({passedComplianceCount} / {totalComplianceCount})
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  الحزمة المرجعية:{' '}
                  <bdi dir="ltr" className="font-code text-indigo-700">{project.annexBundleVersion}</bdi> ·
                  اللغات: <bdi dir="ltr" className="font-code">{(project.enabledLocales ?? ['ar', 'en']).join(', ')}</bdi> ·
                  الأنماط: <bdi dir="ltr" className="font-code">{(project.enabledThemes ?? []).length}</bdi> ·
                  الشاشات: <bdi dir="ltr" className="font-code">{(project.targetBreakpoints ?? []).join(' / ')}</bdi>
                </p>
              </div>
              <span
                className={`text-xs font-bold ${
                  passedComplianceCount === totalComplianceCount
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                {passedComplianceCount === totalComplianceCount ? 'مطابق بالكامل' : 'قيد التحقق'}
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200">
              <table className="w-full min-w-[720px] border-collapse text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="px-4 py-3 text-start">المعرف</th>
                    <th className="px-4 py-3 text-start">المواصفة الإلزامية</th>
                    <th className="px-4 py-3 text-start">الوكيل المدقق</th>
                    <th className="px-4 py-3 text-start">التفاصيل</th>
                    <th className="px-4 py-3 text-start">النتيجة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(project.specCompliance ?? []).map((item) => (
                    <tr key={item.specCode} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-code text-[11px] text-slate-600 whitespace-nowrap">
                        {item.specCode}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{item.titleAr}</td>
                      <td className="px-4 py-3 font-code text-[11px] text-slate-500 whitespace-nowrap">
                        {item.checkedByAgent}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{item.detailAr}</td>
                      <td className="px-4 py-3 font-bold whitespace-nowrap">
                        <span
                          className={
                            item.verdict === 'PASS'
                              ? 'text-emerald-700'
                              : item.verdict === 'FAIL'
                                ? 'text-rose-700'
                                : item.verdict === 'WARN'
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                          }
                        >
                          {item.verdict === 'PASS'
                            ? 'مطابق'
                            : item.verdict === 'FAIL'
                              ? 'مرفوض'
                              : item.verdict === 'WARN'
                                ? 'تنبيه'
                                : 'قيد الانتظار'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'rbac' && (
          <div className="overflow-x-auto">
            {project.rbacMatrix.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                ستظهر مصفوفة الصلاحيات فور اكتمال مرحلة التصميم المعماري (S2).
              </p>
            ) : (
              <table className="w-full min-w-[760px] border-collapse text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="px-4 py-3 text-start">الدور</th>
                    <th className="px-4 py-3 text-start">المورد</th>
                    <th className="px-3 py-3 text-start">إنشاء C</th>
                    <th className="px-3 py-3 text-start">قراءة R</th>
                    <th className="px-3 py-3 text-start">تعديل U</th>
                    <th className="px-3 py-3 text-start">حذف D</th>
                    <th className="px-3 py-3 text-start">اعتماد A</th>
                    <th className="px-3 py-3 text-start">تصدير E</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {project.rbacMatrix.map((row) => (
                    <tr key={`${row.roleKey}-${row.resourceKey}`} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {row.roleLabelAr}{' '}
                        <bdi dir="ltr" className="font-code text-[11px] text-slate-400">({row.roleKey})</bdi>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{row.resourceLabelAr}</td>
                      {(['CREATE', 'READ', 'UPDATE', 'DELETE', 'APPROVE', 'EXPORT'] as const).map((act) => {
                        const perm = row.actions[act];
                        return (
                          <td key={act} className="px-3 py-2.5">
                            {perm.allowed ? (
                              <span className="font-medium text-emerald-700">
                                {SCOPE_LABELS_AR[perm.scope]}
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === 'dashboards' && (
          <div className="p-6">
            {project.dashboards.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                لم يتم توليد مواصفات لوحات الأدوار بعد.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {project.dashboards.map((dash) => (
                  <div key={dash.roleKey} className="border border-slate-200 bg-slate-50 p-4">
                    <h4 className="text-sm font-bold text-slate-900">{dash.roleLabelAr}</h4>
                    <p className="mt-0.5 font-code text-xs text-indigo-700">{dash.routePath}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      النمط: <bdi dir="ltr" className="font-code">{dash.layoutVariant}</bdi>
                    </p>
                    <ul className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-xs text-slate-700">
                      {dash.sidebarItems.map((item) => (
                        <li key={item.route} className="flex items-center justify-between gap-2">
                          <span>{item.labelAr}</span>
                          <bdi dir="ltr" className="font-code text-[10px] text-slate-400">
                            {item.permission}
                          </bdi>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'files' && (
          <div className="grid min-h-[420px] grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-x-reverse lg:divide-y-0">
            <div className="max-h-[480px] overflow-y-auto lg:col-span-4">
              {project.files.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">جاري توليد الملفات...</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {project.files.map((f) => (
                    <li key={f.path}>
                      <button
                        type="button"
                        onClick={() => setSelectedFilePath(f.path)}
                        className={`flex w-full flex-col gap-0.5 px-4 py-2.5 text-start transition-colors ${
                          activeFile?.path === f.path
                            ? 'bg-indigo-50 text-indigo-900'
                            : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <span className="truncate font-code text-xs font-medium">{f.path}</span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {f.category} · {formatBytes(f.sizeBytes)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-col lg:col-span-8">
              {activeFile ? (
                <>
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs">
                    <bdi dir="ltr" className="font-code font-medium text-slate-800">{activeFile.path}</bdi>
                    <bdi dir="ltr" className="font-code text-[11px] text-slate-500">
                      {activeFile.sha256.slice(0, 22)}...
                    </bdi>
                  </div>
                  <pre className="font-code max-h-[440px] flex-1 overflow-auto bg-slate-950 p-4 text-xs leading-6 text-slate-100">
                    {activeFile.content}
                  </pre>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-500">
                  اختر ملفاً لعرض محتواه البرمجي
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'json' && (
          <div className="p-0">
            {selectedStage.envelopes.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                لا توجد رسائل عقد مسجّلة لهذه المرحلة بعد.
              </p>
            ) : (
              <pre className="font-code max-h-[460px] overflow-auto bg-slate-950 p-5 text-xs leading-6 text-slate-100">
                {JSON.stringify(selectedStage.envelopes, null, 2)}
              </pre>
            )}
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="divide-y divide-slate-200">
            {project.logs.map((entry) => (
              <div key={entry.id} className="flex flex-col gap-1 px-5 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5">
                  <p className="text-slate-800">{entry.messageAr}</p>
                  {entry.technicalRef && (
                    <bdi dir="ltr" className="font-code text-[11px] text-slate-500">
                      {entry.technicalRef}
                    </bdi>
                  )}
                </div>
                <span className="shrink-0 text-xs text-slate-400 tabular-nums">
                  {formatDateTimeAr(entry.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
