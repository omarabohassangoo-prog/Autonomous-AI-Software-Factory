import { useState } from 'react';
import { ArrowLeft, ArrowRight, Lock, Plus, Rocket, Trash2 } from 'lucide-react';
import type {
  BreakpointTarget,
  DataScope,
  ProjectInputPayload,
  ProjectScale,
  RepoModuleCatalogItem,
  RepositorySpecRecord,
  RolePreset,
  ServiceCode,
  ThemeVariant,
  UserRoleInput,
} from '../types/factory';
import {
  ARCHITECTURE_OPTIONS,
  DATABASE_OPTIONS,
  SCALE_LABELS_AR,
  SCOPE_LABELS_AR,
  TECH_STACK_OPTIONS,
} from '../lib/format';

interface NewProjectWizardProps {
  presets: RolePreset[];
  repoCatalog: RepoModuleCatalogItem[];
  repositorySpecs: RepositorySpecRecord[];
  annexBundleVersion: string;
  annexBundleSha256: string;
  initialPresetKey?: string;
  onSubmit: (payload: ProjectInputPayload) => Promise<void>;
  onCancel: () => void;
}

const ALL_SERVICES: Array<{ code: ServiceCode; labelAr: string; descAr: string }> = [
  { code: 'SMS', labelAr: 'خدمة إرسال SMS', descAr: 'رموز OTP وتنبيهات نصية' },
  { code: 'EMAIL', labelAr: 'خدمة إرسال Email', descAr: 'رسائل تفاعلية وفواتير' },
  { code: 'WHATSAPP', labelAr: 'خدمة إرسال WhatsApp', descAr: 'إشعارات آلية وWebhook' },
  { code: 'PAYPAL', labelAr: 'خدمة الدفع PayPal', descAr: 'طلبات الدفع والتحقق' },
];

const THEME_OPTIONS: Array<{ code: ThemeVariant; labelAr: string }> = [
  { code: 'Light', labelAr: 'فاتح (Light)' },
  { code: 'Dark', labelAr: 'داكن (Dark)' },
  { code: 'BlueTheme', labelAr: 'أزرق احترافي (BlueTheme)' },
  { code: 'HighContrast', labelAr: 'تباين عالٍ (HighContrast)' },
  { code: 'Glassmorphism', labelAr: 'زجاجي (Glassmorphism)' },
];

const BREAKPOINT_OPTIONS: Array<{ code: BreakpointTarget; labelAr: string; range: string }> = [
  { code: 'PHONE_320', labelAr: 'هواتف ذكية', range: '320px - 430px' },
  { code: 'TABLET_768', labelAr: 'أجهزة لوحية', range: '768px - 1024px' },
  { code: 'DESKTOP_1280', labelAr: 'حواسيب مكتبية', range: '1280px+' },
];

export function NewProjectWizard({
  presets,
  repoCatalog,
  repositorySpecs,
  annexBundleVersion,
  annexBundleSha256,
  initialPresetKey,
  onSubmit,
  onCancel,
}: NewProjectWizardProps) {
  const initialPreset = presets.find((p) => p.presetKey === initialPresetKey) ?? presets[0];

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [projectNameAr, setProjectNameAr] = useState(initialPreset?.sampleProjectNameAr ?? '');
  const [projectName, setProjectName] = useState(initialPreset?.sampleProjectNameEn ?? '');
  const [specifications, setSpecifications] = useState(initialPreset?.sampleSpecsAr ?? '');
  const [techStack, setTechStack] = useState('typescript-node-react');
  const [databaseType, setDatabaseType] = useState('postgresql');
  const [projectScale, setProjectScale] = useState<ProjectScale>('MEDIUM');
  const [architecturePattern, setArchitecturePattern] = useState('clean_architecture');
  const [userRoles, setUserRoles] = useState<UserRoleInput[]>(
    initialPreset ? structuredClone(initialPreset.roles) : [],
  );
  const [enabledServices, setEnabledServices] = useState<ServiceCode[]>([
    'SMS',
    'EMAIL',
    'WHATSAPP',
    'PAYPAL',
  ]);
  const [selectedRepoModules, setSelectedRepoModules] = useState<string[]>(
    repoCatalog.map((m) => m.moduleKey),
  );
  const [enabledLocales, setEnabledLocales] = useState<string[]>(['ar', 'en']);
  const [enabledThemes, setEnabledThemes] = useState<ThemeVariant[]>([
    'Light',
    'Dark',
    'BlueTheme',
    'HighContrast',
    'Glassmorphism',
  ]);
  const [targetBreakpoints, setTargetBreakpoints] = useState<BreakpointTarget[]>([
    'PHONE_320',
    'TABLET_768',
    'DESKTOP_1280',
  ]);
  const [newRoleAr, setNewRoleAr] = useState('');
  const [newRoleKey, setNewRoleKey] = useState('');
  const [newRoleScope, setNewRoleScope] = useState<Exclude<DataScope, 'NONE'>>('ASSIGNED');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const applyPreset = (presetKey: string) => {
    const preset = presets.find((p) => p.presetKey === presetKey);
    if (!preset) return;
    setProjectNameAr(preset.sampleProjectNameAr);
    setProjectName(preset.sampleProjectNameEn);
    setSpecifications(preset.sampleSpecsAr);
    setUserRoles(structuredClone(preset.roles));
    setError(null);
  };

  const addRole = () => {
    const label = newRoleAr.trim();
    const key = newRoleKey
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_');
    if (!label || !key) {
      setError('يرجى إدخال اسم الدور بالعربية والمعرف الإنجليزي.');
      return;
    }
    if (userRoles.some((r) => r.roleKey === key)) {
      setError('المعرف الإنجليزي للدور مستخدم بالفعل.');
      return;
    }
    setUserRoles((prev) => [
      ...prev,
      {
        roleKey: key,
        roleLabelAr: label,
        roleLabelEn: key.replace(/_/g, ' '),
        dataScope: newRoleScope,
        templateType: newRoleScope === 'ALL' ? 'ADMIN' : newRoleScope === 'OWN' ? 'CLIENT' : 'EXTENSIBLE',
        hierarchyLevel: newRoleScope === 'ALL' ? 90 : newRoleScope === 'OWN' ? 20 : 55,
      },
    ]);
    setNewRoleAr('');
    setNewRoleKey('');
    setError(null);
  };

  const toggleService = (code: ServiceCode) => {
    setEnabledServices((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const toggleRepoModule = (moduleKey: string, mandatory: boolean) => {
    if (mandatory) return;
    setSelectedRepoModules((prev) =>
      prev.includes(moduleKey) ? prev.filter((k) => k !== moduleKey) : [...prev, moduleKey],
    );
  };

  const toggleLocale = (locale: string) => {
    if (locale === 'ar') return;
    setEnabledLocales((prev) =>
      prev.includes(locale) ? prev.filter((l) => l !== locale) : [...prev, locale],
    );
  };

  const toggleTheme = (theme: ThemeVariant) => {
    setEnabledThemes((prev) => {
      if (prev.includes(theme)) {
        return prev.length > 1 ? prev.filter((t) => t !== theme) : prev;
      }
      return [...prev, theme];
    });
  };

  const toggleBreakpoint = (bp: BreakpointTarget) => {
    setTargetBreakpoints((prev) => {
      if (prev.includes(bp)) {
        return prev.length > 1 ? prev.filter((b) => b !== bp) : prev;
      }
      return [...prev, bp];
    });
  };

  const goNext = () => {
    setError(null);
    if (step === 1 && (!projectNameAr.trim() || specifications.trim().length < 10)) {
      setError('يرجى إدخال اسم المشروع ووصف واضح للمواصفات (10 أحرف على الأقل).');
      return;
    }
    if (step === 3 && userRoles.length === 0) {
      setError('يرجى تعريف دور مستخدم واحد على الأقل.');
      return;
    }
    setStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4);
  };

  const handleLaunch = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        projectName: projectName.trim() || projectNameAr.trim(),
        projectNameAr: projectNameAr.trim(),
        specifications: specifications.trim(),
        techStack,
        databaseType,
        projectScale,
        architecturePattern,
        userRoles,
        enabledServices,
        selectedRepoModules,
        enabledLocales,
        enabledThemes,
        targetBreakpoints,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء خط الإنتاج.');
    } finally {
      setSubmitting(false);
    }
  };

  const steps: Array<{ id: 1 | 2 | 3 | 4; label: string }> = [
    { id: 1, label: '01. المشروع والمواصفات' },
    { id: 2, label: '02. التقنية والمعمارية' },
    { id: 3, label: '03. الأدوار والخدمات' },
    { id: 4, label: '04. المراجعة والتشغيل' },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">إنشاء مشروع جديد</h2>
          <p className="mt-1 text-sm text-slate-500">
            أدخل مواصفات النظام والأدوار ليبدأ خط الإنتاج بتوليد المشروع وتدقيقه وتغليفه.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="preset-select" className="text-xs font-medium text-slate-600 whitespace-nowrap">
            قالب جاهز:
          </label>
          <select
            id="preset-select"
            defaultValue={initialPreset?.presetKey ?? 'law_firm'}
            onChange={(e) => applyPreset(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
          >
            {presets.map((p) => (
              <option key={p.presetKey} value={p.presetKey}>
                {p.labelAr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Stepper bar */}
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 sm:grid-cols-4">
        {steps.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => s.id <= step && setStep(s.id)}
            className={`whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
              step === s.id
                ? 'bg-white text-indigo-800 shadow-sm'
                : s.id < step
                  ? 'text-slate-700 hover:text-slate-900'
                  : 'text-slate-400'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="border border-slate-200 bg-white p-6">
        {step === 1 && (
          <div className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-900">
                  اسم المشروع (بالعربية للواجهة)
                </label>
                <input
                  type="text"
                  value={projectNameAr}
                  onChange={(e) => setProjectNameAr(e.target.value)}
                  placeholder="مثال: نظام إدارة مكتب محامي"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-900">
                  الاسم البرمجي (بالإنجليزية للكود والـ ZIP)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="Law Firm Management System"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-start font-code text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-900">
                وصف المواصفات الوظيفية وقواعد العمل
              </label>
              <textarea
                rows={6}
                value={specifications}
                onChange={(e) => setSpecifications(e.target.value)}
                placeholder="اشرح تفاصيل النظام، العمليات الأساسية، التقارير المطلوبة، قواعد الدفع والإشعارات..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm leading-7 text-slate-900 focus:border-indigo-600 focus:outline-none"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="grid gap-5 md:grid-cols-3">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-900">لغة البرمجة / الحزمة</label>
                <select
                  value={techStack}
                  onChange={(e) => setTechStack(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
                  {TECH_STACK_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.labelAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-900">محرك قاعدة البيانات</label>
                <select
                  value={databaseType}
                  onChange={(e) => setDatabaseType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
                  {DATABASE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.labelAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-900">النمط المعماري</label>
                <select
                  value={architecturePattern}
                  onChange={(e) => setArchitecturePattern(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
                  {ARCHITECTURE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.labelAr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-900">حجم المشروع</label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(['SMALL', 'MEDIUM', 'LARGE', 'ENTERPRISE_GIANT'] as ProjectScale[]).map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => setProjectScale(scale)}
                    className={`rounded-lg border px-4 py-3 text-sm font-semibold transition-colors ${
                      projectScale === scale
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {SCALE_LABELS_AR[scale]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-5">
              <p className="text-sm font-medium text-slate-900">وحدات المخزن البرمجي الجاهز المضمّنة</p>
              <div className="grid gap-3 md:grid-cols-2">
                {repoCatalog.map((mod) => {
                  const checked = selectedRepoModules.includes(mod.moduleKey);
                  return (
                    <label
                      key={mod.moduleKey}
                      className={`flex cursor-pointer items-start gap-3 border p-3.5 text-sm ${
                        checked ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={mod.mandatory}
                        onChange={() => toggleRepoModule(mod.moduleKey, mod.mandatory)}
                        className="mt-1 h-4 w-4 accent-indigo-700"
                      />
                      <div>
                        <p className="font-semibold text-slate-900">
                          {mod.categoryLabelAr}
                          {mod.mandatory ? ' · أساسي' : ''}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">{mod.displayNameAr}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-200 pt-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-medium text-slate-900">
                  ملحق المواصفات الإلزامية المحقونة تلقائياً ({repositorySpecs.length} / {repositorySpecs.length})
                </p>
                <bdi dir="ltr" className="font-code text-xs text-indigo-700">
                  {annexBundleVersion} · {annexBundleSha256.slice(0, 18)}...
                </bdi>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {repositorySpecs.map((spec) => (
                  <div
                    key={spec.specCode}
                    className="flex items-start gap-2 border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{spec.titleAr}</p>
                      <p className="truncate font-code text-[10px] text-slate-500">{spec.specCode}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-200 pt-5">
              <h3 className="text-sm font-medium text-slate-900">
                تخصيص تجربة المستخدم (اللغات، الأنماط الخمسة، أحجام الشاشات)
              </h3>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2 border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-semibold text-slate-800">اللغات المدعومة</p>
                  <label className="flex items-center gap-2 text-xs text-slate-800">
                    <input type="checkbox" checked disabled className="h-4 w-4 accent-indigo-700" />
                    <span>العربية (RTL أساسية)</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-800">
                    <input
                      type="checkbox"
                      checked={enabledLocales.includes('en')}
                      onChange={() => toggleLocale('en')}
                      className="h-4 w-4 accent-indigo-700"
                    />
                    <span>الإنجليزية (LTR إضافية)</span>
                  </label>
                </div>

                <div className="space-y-2 border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-semibold text-slate-800">الأنماط المرئية ({enabledThemes.length} / 5)</p>
                  <div className="space-y-1.5">
                    {THEME_OPTIONS.map((t) => (
                      <label key={t.code} className="flex cursor-pointer items-center gap-2 text-xs text-slate-800">
                        <input
                          type="checkbox"
                          checked={enabledThemes.includes(t.code)}
                          onChange={() => toggleTheme(t.code)}
                          className="h-4 w-4 accent-indigo-700"
                        />
                        <span>{t.labelAr}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-xs font-semibold text-slate-800">أحجام الشاشات المستهدفة</p>
                  <div className="space-y-1.5">
                    {BREAKPOINT_OPTIONS.map((bp) => (
                      <label key={bp.code} className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-800">
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={targetBreakpoints.includes(bp.code)}
                            onChange={() => toggleBreakpoint(bp.code)}
                            className="h-4 w-4 accent-indigo-700"
                          />
                          <span>{bp.labelAr}</span>
                        </span>
                        <bdi dir="ltr" className="font-code text-[10px] text-slate-500">
                          {bp.range}
                        </bdi>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  الأدوار والمستخدمون الديناميكيون ({userRoles.length})
                </h3>
                <span className="text-xs text-slate-500">يولّد المصنع لوحة تحكم وصلاحيات RBAC مستقلة لكل دور</span>
              </div>

              <div className="overflow-x-auto border border-slate-200">
                <table className="w-full min-w-[600px] border-collapse text-start text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="px-4 py-2.5 text-start">الاسم بالعربية</th>
                      <th className="px-4 py-2.5 text-start">المعرف الإنجليزي</th>
                      <th className="px-4 py-2.5 text-start">نطاق البيانات</th>
                      <th className="px-4 py-2.5 text-start">نوع القالب</th>
                      <th className="px-4 py-2.5 text-start">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {userRoles.map((r) => (
                      <tr key={r.roleKey}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{r.roleLabelAr}</td>
                        <td className="px-4 py-2.5 font-code text-xs text-slate-600">{r.roleKey}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">{SCOPE_LABELS_AR[r.dataScope]}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {r.templateType === 'ADMIN'
                            ? 'لوحة مدير المنصة'
                            : r.templateType === 'CLIENT'
                              ? 'لوحة العميل'
                              : 'قالب قابل للتوسع'}
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            type="button"
                            onClick={() => setUserRoles((prev) => prev.filter((item) => item.roleKey !== r.roleKey))}
                            className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:underline"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>حذف</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-3 border border-slate-200 bg-slate-50 p-4 md:grid-cols-4">
                <input
                  type="text"
                  value={newRoleAr}
                  onChange={(e) => setNewRoleAr(e.target.value)}
                  placeholder="اسم الدور بالعربية (مثال: مراقب)"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={newRoleKey}
                  onChange={(e) => setNewRoleKey(e.target.value)}
                  placeholder="auditor"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-start font-code text-sm text-slate-900"
                />
                <select
                  value={newRoleScope}
                  onChange={(e) => setNewRoleScope(e.target.value as Exclude<DataScope, 'NONE'>)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="ALL">جميع البيانات</option>
                  <option value="TEAM">الفريق فقط</option>
                  <option value="ASSIGNED">المسندة فقط</option>
                  <option value="LINKED">المرتبطة فقط</option>
                  <option value="OWN">بياناته فقط</option>
                </select>
                <button
                  type="button"
                  onClick={addRole}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة دور</span>
                </button>
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-200 pt-5">
              <h3 className="text-sm font-semibold text-slate-900">الخدمات الجاهزة المدمجة</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {ALL_SERVICES.map((svc) => {
                  const active = enabledServices.includes(svc.code);
                  return (
                    <label
                      key={svc.code}
                      className={`flex cursor-pointer flex-col gap-1 border p-3.5 text-sm ${
                        active ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleService(svc.code)}
                          className="h-4 w-4 accent-indigo-700"
                        />
                        <span className="font-semibold text-slate-900">{svc.labelAr}</span>
                      </div>
                      <span className="text-xs text-slate-600">{svc.descAr}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <h3 className="text-base font-semibold text-slate-900">ملخص اعتماد المشروع قبل التشغيل</h3>
            <div className="grid gap-4 border border-slate-200 bg-slate-50 p-5 text-sm md:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">اسم المشروع</p>
                <p className="mt-0.5 font-semibold text-slate-900">{projectNameAr}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">الحزمة وقاعدة البيانات</p>
                <p className="mt-0.5 font-code text-xs text-slate-800">
                  {techStack} · {databaseType} · {architecturePattern}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">حجم المشروع</p>
                <p className="mt-0.5 font-medium text-slate-900">{SCALE_LABELS_AR[projectScale]}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">الأدوار ({userRoles.length})</p>
                <p className="mt-0.5 text-slate-800">{userRoles.map((r) => r.roleLabelAr).join(' · ')}</p>
              </div>
              <div className="md:col-span-2">
                <p className="text-xs text-slate-500">الخدمات المدمجة</p>
                <p className="mt-0.5 font-code text-xs text-slate-800">{enabledServices.join(' · ')}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">اللغات وأحجام الشاشات</p>
                <p className="mt-0.5 font-code text-xs text-slate-800">
                  {enabledLocales.join(', ')} · {targetBreakpoints.join(' / ')}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">الأنماط المرئية ({enabledThemes.length})</p>
                <p className="mt-0.5 font-code text-xs text-slate-800">{enabledThemes.join(' · ')}</p>
              </div>
              <div className="md:col-span-2">
                <p className="text-xs text-slate-500">حزمة الملحق الإلزامي المقفولة</p>
                <p className="mt-0.5 text-xs font-medium text-emerald-700">
                  <bdi dir="ltr" className="font-code">{annexBundleVersion}</bdi> · {repositorySpecs.length} مواصفات إلزامية مدمجة بالكامل
                </p>
              </div>
              <div className="md:col-span-2">
                <p className="text-xs text-slate-500">المواصفات</p>
                <p className="mt-1 leading-7 text-slate-700">{specifications}</p>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              عند التشغيل، سيبدأ خط الإنتاج عبر المراحل <bdi dir="ltr">S0 → S7</bdi> مستخدماً وكلاء الذكاء الاصطناعي وموجه الحصص والتبديل التلقائي، مع حفظ كافة المخرجات وتجهيز ملف ZIP للتنزيل.
            </p>
          </div>
        )}
      </div>

      {/* Navigation controls */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={step === 1 ? onCancel : () => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowRight className="h-4 w-4" />
          <span>{step === 1 ? 'إلغاء' : 'السابق'}</span>
        </button>

        {step < 4 ? (
          <button
            type="button"
            onClick={goNext}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
          >
            <span>التالي</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={handleLaunch}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            <Rocket className="h-4 w-4" />
            <span>{submitting ? 'جاري تشغيل خط الإنتاج...' : 'اعتماد المواصفات وبدء خط الإنتاج'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
