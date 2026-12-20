import { ArrowLeft, Download, Play, Plus } from 'lucide-react';
import type { FactoryStateSnapshot, ProjectRecord } from '../types/factory';
import {
  formatDateTimeAr,
  LIFECYCLE_LABELS_AR,
  SCALE_LABELS_AR,
  statusTextTone,
} from '../lib/format';

interface OverviewViewProps {
  state: FactoryStateSnapshot;
  onStartWizard: (presetKey?: string) => void;
  onOpenProject: (project: ProjectRecord) => void;
  onNavigate: (view: 'projects' | 'quota' | 'repository' | 'services') => void;
}

export function OverviewView({
  state,
  onStartWizard,
  onOpenProject,
  onNavigate,
}: OverviewViewProps) {
  const completedCount = state.projects.filter((p) => p.lifecycleStatus === 'COMPLETED').length;
  const activeCount = state.projects.filter((p) => p.lifecycleStatus === 'ACTIVE_PIPELINE').length;
  const liveSlots = state.quotaSlots.filter((s) => s.isEnabled && s.isLiveBackend);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            خط إنتاج برمجي مستقل يعمل بوكلاء الذكاء الاصطناعي
          </h2>
          <p className="text-sm leading-7 text-slate-600 md:text-base">
            حوّل مواصفات مشروعك والأدوار المطلوبة إلى بنية معمارية، قاعدة بيانات، صلاحيات ديناميكية، واجهات عربية RTL، وحزمة مشروع كاملة قابلة للتنزيل بصيغة ZIP.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onStartWizard()}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800"
        >
          <Plus className="h-4 w-4" />
          <span>بدء مشروع جديد</span>
        </button>
      </div>

      {/* Single-elevation metric strip without nested cards */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 border border-slate-200 bg-white lg:grid-cols-4 lg:divide-x lg:divide-x-reverse lg:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">المشاريع المحفوظة</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{state.projects.length}</p>
          <p className="mt-1 text-xs text-slate-500">
            {completedCount} مكتمل · {activeCount} قيد التنفيذ
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">أحداث التبديل التلقائي</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{state.failoverEvents.length}</p>
          <button
            type="button"
            onClick={() => onNavigate('quota')}
            className="mt-1 text-xs font-medium text-indigo-700 hover:underline"
          >
            {liveSlots.length} نماذج نشطة · إدارة الحصص
          </button>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">وحدات المخزن البرمجي</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{state.repoCatalog.length}</p>
          <button
            type="button"
            onClick={() => onNavigate('repository')}
            className="mt-1 text-xs font-medium text-indigo-700 hover:underline"
          >
            استعراض القوالب الجاهزة
          </button>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">الخدمات الجاهزة المدمجة</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{state.serviceConfigs.length}</p>
          <button
            type="button"
            onClick={() => onNavigate('services')}
            className="mt-1 text-xs font-medium text-indigo-700 hover:underline"
          >
            إعدادات وقوالب واختبار الخدمات
          </button>
        </div>
      </div>

      {/* Quick launch presets */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            قوالب أنظمة متعددة الأدوار جاهزة للتشغيل الفوري
          </h3>
          <span className="text-xs text-slate-500">انقر لتهيئة المعالج تلقائياً</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {state.rolePresets.map((preset) => (
            <button
              key={preset.presetKey}
              type="button"
              onClick={() => onStartWizard(preset.presetKey)}
              className="group flex flex-col justify-between border border-slate-200 bg-white p-5 text-start transition-colors hover:border-indigo-300 hover:bg-slate-50"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-base font-semibold text-slate-900">{preset.labelAr}</h4>
                  <ArrowLeft className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:-translate-x-1 group-hover:text-indigo-700" />
                </div>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">{preset.sampleSpecsAr}</p>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="font-medium text-slate-700 tabular-nums">{preset.roles.length} أدوار:</span>
                <span>{preset.roles.map((r) => r.roleLabelAr).join(' · ')}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent stored projects */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">أحدث المشاريع في مساحة العمل</h3>
          {state.projects.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-medium text-indigo-700 hover:underline"
            >
              عرض كل المشاريع ({state.projects.length})
            </button>
          )}
        </div>

        {state.projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">لا توجد مشاريع محفوظة بعد</p>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              اختر أحد القوالب بالأعلى أو أنشئ مشروعاً جديداً لتشغيل خط إنتاج الوكلاء ومتابعة البناء والتصدير بصيغة ZIP.
            </p>
            <button
              type="button"
              onClick={() => onStartWizard('law_firm')}
              className="mt-5 inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              <Play className="h-4 w-4" />
              <span>تجربة مثال مكتب محامي</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 bg-white">
            <table className="w-full min-w-[700px] border-collapse text-start text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-4 py-3 text-start">المشروع</th>
                  <th className="px-4 py-3 text-start">الحزمة / القاعدة</th>
                  <th className="px-4 py-3 text-start">الحجم والأدوار</th>
                  <th className="px-4 py-3 text-start">الحالة</th>
                  <th className="px-4 py-3 text-start">آخر تحديث</th>
                  <th className="px-4 py-3 text-start">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {state.projects.slice(0, 5).map((project) => (
                  <tr key={project.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{project.projectNameAr}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <bdi dir="ltr" className="font-code">
                        {project.techStack} / {project.databaseType}
                      </bdi>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                      {SCALE_LABELS_AR[project.projectScale]} · {project.userRoles.length} أدوار
                    </td>
                    <td className={`px-4 py-3 text-xs font-semibold ${statusTextTone(project.lifecycleStatus)}`}>
                      {LIFECYCLE_LABELS_AR[project.lifecycleStatus]}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 tabular-nums">
                      {formatDateTimeAr(project.updatedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenProject(project)}
                          className="whitespace-nowrap text-xs font-semibold text-indigo-700 hover:underline"
                        >
                          متابعة خط الإنتاج
                        </button>
                        {project.lifecycleStatus === 'COMPLETED' && (
                          <a
                            href={`/api/projects/${project.id}/export.zip`}
                            className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>ZIP</span>
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
