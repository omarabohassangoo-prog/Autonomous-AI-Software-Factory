import { useMemo, useState } from 'react';
import { Download, Play, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import type { ProjectLifecycle, ProjectRecord } from '../types/factory';
import {
  formatDateTimeAr,
  LIFECYCLE_LABELS_AR,
  SCALE_LABELS_AR,
  statusTextTone,
} from '../lib/format';

interface ProjectsHistoryViewProps {
  projects: ProjectRecord[];
  onOpenProject: (project: ProjectRecord) => void;
  onResumeProject: (projectId: string) => Promise<void>;
  onRetryProject: (projectId: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onStartNew: () => void;
}

export function ProjectsHistoryView({
  projects,
  onOpenProject,
  onResumeProject,
  onRetryProject,
  onDeleteProject,
  onStartNew,
}: ProjectsHistoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ProjectLifecycle>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      const matchStatus = statusFilter === 'ALL' || p.lifecycleStatus === statusFilter;
      const matchQuery =
        !q ||
        p.projectNameAr.toLowerCase().includes(q) ||
        p.projectName.toLowerCase().includes(q) ||
        p.techStack.toLowerCase().includes(q) ||
        p.databaseType.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [projects, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">سجل المشاريع ومساحة العمل</h2>
          <p className="mt-1 text-sm text-slate-600">
            تُحفظ كافة المشاريع السابقة والجديدة بشكل دائم لمتابعة التطوير أو إعادة التشغيل أو التنزيل بصيغة ZIP في أي وقت.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
        >
          <Plus className="h-4 w-4" />
          <span>مشروع جديد</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم المشروع أو التقنية..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 ps-9 pe-3 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'ALL', label: 'الكل' },
              { id: 'COMPLETED', label: 'مكتمل' },
              { id: 'ACTIVE_PIPELINE', label: 'قيد التنفيذ' },
              { id: 'paused_at_fault', label: 'متوقف عند خطأ' },
              { id: 'ESCALATED_HITL', label: 'تصعيد بشري' },
              { id: 'blocked_cohesion_repair', label: 'محظور الترابط' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === f.id
                  ? 'bg-white text-indigo-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">لا توجد مشاريع مطابقة</p>
          <p className="mt-1 text-xs text-slate-500">
            عدّل معايير البحث أو ابدأ مشروعاً جديداً داخل المصنع.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((project) => (
            <div key={project.id} className="flex flex-col justify-between border border-slate-200 bg-white p-5">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{project.projectNameAr}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <bdi dir="ltr" className="font-code">
                        {project.techStack} / {project.databaseType}
                      </bdi>
                      {' · '}
                      {SCALE_LABELS_AR[project.projectScale]}
                    </p>
                  </div>
                  <span className={`shrink-0 text-xs font-semibold ${statusTextTone(project.lifecycleStatus)}`}>
                    {LIFECYCLE_LABELS_AR[project.lifecycleStatus]}
                  </span>
                </div>
                <p className="line-clamp-2 text-sm leading-6 text-slate-600">{project.specifications}</p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {project.userRoles.length} أدوار · {project.files.length} ملفاً · آخر تحديث {formatDateTimeAr(project.updatedAt)}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenProject(project)}
                    className="whitespace-nowrap rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
                  >
                    {project.lifecycleStatus === 'COMPLETED' ? 'عرض ومتابعة' : 'مراقبة خط الإنتاج'}
                  </button>
                  {project.lifecycleStatus === 'COMPLETED' && (
                    <a
                      href={`/api/projects/${project.id}/export.zip`}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>تنزيل ZIP</span>
                    </a>
                  )}
                  {(project.lifecycleStatus === 'paused_at_fault' || project.faultCheckpoint) && (
                    <button
                      type="button"
                      onClick={() => void onResumeProject(project.id)}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>استئناف من التوقف</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {project.lifecycleStatus !== 'ACTIVE_PIPELINE' && (
                    <button
                      type="button"
                      onClick={() => void (project.faultCheckpoint ? onResumeProject(project.id) : onRetryProject(project.id))}
                      className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-indigo-700"
                      title={project.faultCheckpoint ? 'استئناف من نقطة التوقف' : 'إعادة تشغيل'}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onDeleteProject(project.id)}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-700"
                    title="حذف المشروع"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
