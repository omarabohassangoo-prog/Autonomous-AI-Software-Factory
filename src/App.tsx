import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Blocks,
  FolderGit2,
  LayoutDashboard,
  Menu,
  Plus,
  Settings2,
  X,
} from 'lucide-react';
import type {
  FactoryStateSnapshot,
  ProjectInputPayload,
  ProjectRecord,
  ServiceCode,
  ServiceLogEntry,
  ServiceTemplateRecord,
  ThemeVariant,
} from './types/factory';
import { LivePipelineView } from './components/LivePipelineView';
import { NewProjectWizard } from './components/NewProjectWizard';
import { OverviewView } from './components/OverviewView';
import { ProjectsHistoryView } from './components/ProjectsHistoryView';
import { QuotaMonitorView } from './components/QuotaMonitorView';
import { RepositoryView } from './components/RepositoryView';
import { ServicesManagerView } from './components/ServicesManagerView';

type ViewId = 'overview' | 'wizard' | 'pipeline' | 'projects' | 'quota' | 'repository' | 'services';

const NAV_ITEMS: Array<{ id: ViewId; labelAr: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', labelAr: 'نظرة عامة', icon: LayoutDashboard },
  { id: 'wizard', labelAr: 'مشروع جديد', icon: Plus },
  { id: 'projects', labelAr: 'سجل المشاريع', icon: FolderGit2 },
  { id: 'quota', labelAr: 'الحصص والتبديل', icon: Activity },
  { id: 'repository', labelAr: 'المخزن الجاهز', icon: Blocks },
  { id: 'services', labelAr: 'الخدمات المدمجة', icon: Settings2 },
];

const THEME_CHOICES: Array<{ value: ThemeVariant; labelAr: string }> = [
  { value: 'Light', labelAr: 'فاتح (Light)' },
  { value: 'Dark', labelAr: 'داكن (Dark)' },
  { value: 'BlueTheme', labelAr: 'أزرق احترافي (BlueTheme)' },
  { value: 'HighContrast', labelAr: 'تباين عالٍ (HighContrast)' },
  { value: 'Glassmorphism', labelAr: 'زجاجي (Glassmorphism)' },
];

export default function App() {
  const [state, setState] = useState<FactoryStateSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<ViewId>('overview');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [wizardPresetKey, setWizardPresetKey] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeVariant>(() => {
    try {
      const saved = window.localStorage.getItem('factory_theme') as ThemeVariant | null;
      if (saved && THEME_CHOICES.some((t) => t.value === saved)) return saved;
    } catch {
      // Ignore storage errors
    }
    return 'Light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem('factory_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('تعذر تحميل حالة المصنع.');
      const data = (await res.json()) as FactoryStateSnapshot;
      setState(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'خطأ في الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  const handleProjectUpdate = useCallback((updated: ProjectRecord) => {
    setState((prev) => {
      if (!prev) return prev;
      const exists = prev.projects.some((p) => p.id === updated.id);
      const projects = exists
        ? prev.projects.map((p) => (p.id === updated.id ? updated : p))
        : [updated, ...prev.projects];
      return { ...prev, projects };
    });
  }, []);

  const handleCreateProject = async (payload: ProjectInputPayload) => {
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'تعذر إنشاء المشروع.');
    }
    const created = data as ProjectRecord;
    handleProjectUpdate(created);
    setSelectedProjectId(created.id);
    setView('pipeline');
  };

  const handleRetryProject = async (projectId: string) => {
    const res = await fetch(`/api/projects/${projectId}/retry`, { method: 'POST' });
    if (res.ok) {
      const updated = (await res.json()) as ProjectRecord;
      handleProjectUpdate(updated);
      setSelectedProjectId(updated.id);
      setView('pipeline');
    }
  };

  const handleResumeProject = async (projectId: string) => {
    const res = await fetch(`/api/projects/${projectId}/resume`, { method: 'POST' });
    if (res.ok) {
      const updated = (await res.json()) as ProjectRecord;
      handleProjectUpdate(updated);
      setSelectedProjectId(updated.id);
      setView('pipeline');
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    const res = await fetch(`/api/projects/${projectId}`, { method: 'DELETE' });
    if (res.ok) {
      setState((prev) =>
        prev ? { ...prev, projects: prev.projects.filter((p) => p.id !== projectId) } : prev,
      );
      if (selectedProjectId === projectId) {
        setSelectedProjectId(null);
        setView('projects');
      }
    }
  };

  const handleToggleSlot = async (slotId: string, isEnabled: boolean) => {
    await fetch(`/api/quota/slots/${slotId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isEnabled }),
    });
    await fetchState();
  };

  const handleResetSlot = async (slotId: string) => {
    await fetch(`/api/quota/slots/${slotId}/reset`, { method: 'POST' });
    await fetchState();
  };

  const handleToggleSimulate429 = async (enabled: boolean) => {
    await fetch('/api/quota/simulate-429', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    });
    await fetchState();
  };

  const handleSaveServiceConfig = async (
    code: ServiceCode,
    payload: {
      isEnabled: boolean;
      mode: 'SANDBOX' | 'LIVE';
      activeProvider: string;
      publicConfig: Record<string, string>;
    },
  ) => {
    await fetch(`/api/services/${code}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    await fetchState();
  };

  const handleSaveTemplate = async (payload: Partial<ServiceTemplateRecord>) => {
    const res = await fetch('/api/services/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'تعذر حفظ القالب.');
    }
    await fetchState();
  };

  const handleDeleteTemplate = async (id: string) => {
    await fetch(`/api/services/templates/${id}`, { method: 'DELETE' });
    await fetchState();
  };

  const handleRunServiceTest = async (payload: {
    serviceCode: ServiceCode;
    recipient: string;
    templateId?: string;
    sampleVars?: Record<string, string>;
  }): Promise<ServiceLogEntry> => {
    const res = await fetch('/api/services/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'فشل الفحص التشخيصي.');
    }
    await fetchState();
    return data as ServiceLogEntry;
  };

  const activeProject = state?.projects.find((p) => p.id === selectedProjectId) ?? null;

  const pageTitle: Record<ViewId, string> = {
    overview: 'نظرة عامة',
    wizard: 'إنشاء مشروع جديد',
    pipeline: 'خط الإنتاج المباشر',
    projects: 'سجل المشاريع',
    quota: 'مراقبة الحصص والتبديل التلقائي',
    repository: 'المخزن البرمجي الجاهز',
    services: 'الخدمات الجاهزة المدمجة',
  };

  const navigate = (next: ViewId) => {
    setView(next);
    setMobileMenuOpen(false);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        جاري تهيئة بيئة مصنع البرمجيات الذكي...
      </div>
    );
  }

  if (loadError || !state) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-6 text-center">
        <p className="text-sm font-semibold text-rose-800">{loadError || 'تعذر تحميل البيانات.'}</p>
        <button
          type="button"
          onClick={() => void fetchState()}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  return (
    <div dir="rtl" className="factory-shell flex min-h-screen">
      {/* Persistent Right-Side RTL Sidebar (Desktop) */}
      <aside className="factory-sidebar hidden w-64 shrink-0 flex-col border-e lg:flex">
        <div className="border-b border-white/10 px-6 py-5">
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="text-start text-lg font-bold tracking-tight text-white whitespace-nowrap"
          >
            مصنع البرمجيات الذكي
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              view === item.id || (item.id === 'projects' && view === 'pipeline');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center gap-3 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-indigo-700 text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.labelAr}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-white/10 px-4 py-4">
          <div className="space-y-1.5">
            <label htmlFor="factory-theme-select" className="block text-[11px] font-medium text-slate-300">
              مظهر الواجهة (5 أنماط)
            </label>
            <select
              id="factory-theme-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeVariant)}
              className="w-full rounded-lg border border-white/20 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none"
            >
              {THEME_CHOICES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.labelAr}
                </option>
              ))}
            </select>
          </div>
          <p className="text-[11px] text-slate-400">
            واجهة عربية RTL · كود إنجليزي
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="flex w-72 flex-col bg-slate-900 text-slate-100 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <span className="text-base font-bold text-white">مصنع البرمجيات الذكي</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                      active ? 'bg-indigo-700 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.labelAr}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-white/10 px-4 py-4">
              <label htmlFor="factory-theme-select-mobile" className="mb-1.5 block text-[11px] font-medium text-slate-300">
                مظهر الواجهة
              </label>
              <select
                id="factory-theme-select-mobile"
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemeVariant)}
                className="w-full rounded-lg border border-white/20 bg-slate-900 px-2.5 py-2 text-xs text-white"
              >
                {THEME_CHOICES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.labelAr}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق القائمة"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-slate-950/40"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="factory-header sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden"
              aria-label="فتح القائمة"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="truncate font-semibold text-slate-900">{pageTitle[view]}</span>
              {view === 'pipeline' && activeProject && (
                <>
                  <span className="text-slate-300">/</span>
                  <span className="truncate text-slate-600">{activeProject.projectNameAr}</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setWizardPresetKey(undefined);
              navigate('wizard');
            }}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            <span>مشروع جديد</span>
          </button>
        </header>

        <main className="factory-main mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {view === 'overview' && (
            <OverviewView
              state={state}
              onStartWizard={(presetKey) => {
                setWizardPresetKey(presetKey);
                navigate('wizard');
              }}
              onOpenProject={(project) => {
                setSelectedProjectId(project.id);
                navigate('pipeline');
              }}
              onNavigate={(target) => navigate(target)}
            />
          )}

          {view === 'wizard' && (
            <NewProjectWizard
              presets={state.rolePresets}
              repoCatalog={state.repoCatalog}
              repositorySpecs={state.repositorySpecs}
              annexBundleVersion={state.annexBundleVersion}
              annexBundleSha256={state.annexBundleSha256}
              initialPresetKey={wizardPresetKey}
              onSubmit={handleCreateProject}
              onCancel={() => navigate('overview')}
            />
          )}

          {view === 'pipeline' && activeProject && (
            <LivePipelineView
              project={activeProject}
              onProjectUpdate={handleProjectUpdate}
              onResumeProject={handleResumeProject}
              onRetryProject={handleRetryProject}
              onBack={() => navigate('projects')}
            />
          )}

          {view === 'projects' && (
            <ProjectsHistoryView
              projects={state.projects}
              onOpenProject={(project) => {
                setSelectedProjectId(project.id);
                navigate('pipeline');
              }}
              onResumeProject={handleResumeProject}
              onRetryProject={handleRetryProject}
              onDeleteProject={handleDeleteProject}
              onStartNew={() => navigate('wizard')}
            />
          )}

          {view === 'quota' && (
            <QuotaMonitorView
              state={state}
              onToggleSlot={handleToggleSlot}
              onResetSlot={handleResetSlot}
              onToggleSimulate429={handleToggleSimulate429}
            />
          )}

          {view === 'repository' && (
            <RepositoryView
              modules={state.repoCatalog}
              repositorySpecs={state.repositorySpecs}
              annexBundleVersion={state.annexBundleVersion}
              annexBundleSha256={state.annexBundleSha256}
            />
          )}

          {view === 'services' && (
            <ServicesManagerView
              state={state}
              onSaveServiceConfig={handleSaveServiceConfig}
              onSaveTemplate={handleSaveTemplate}
              onDeleteTemplate={handleDeleteTemplate}
              onRunServiceTest={handleRunServiceTest}
            />
          )}
        </main>
      </div>
    </div>
  );
}
