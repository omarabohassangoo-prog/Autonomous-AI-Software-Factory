import { useState } from 'react';
import { Plus, Send, Trash2 } from 'lucide-react';
import type {
  FactoryStateSnapshot,
  ServiceCode,
  ServiceLogEntry,
  ServiceTemplateRecord,
} from '../types/factory';
import { formatDateTimeAr } from '../lib/format';

interface ServicesManagerViewProps {
  state: FactoryStateSnapshot;
  onSaveServiceConfig: (
    code: ServiceCode,
    payload: {
      isEnabled: boolean;
      mode: 'SANDBOX' | 'LIVE';
      activeProvider: string;
      publicConfig: Record<string, string>;
    },
  ) => Promise<void>;
  onSaveTemplate: (payload: Partial<ServiceTemplateRecord>) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onRunServiceTest: (payload: {
    serviceCode: ServiceCode;
    recipient: string;
    templateId?: string;
    sampleVars?: Record<string, string>;
  }) => Promise<ServiceLogEntry>;
}

type ServicesTab = 'settings' | 'templates' | 'tester';

const PLACEHOLDER_CHIPS = ['{{user_name}}', '{{otp_code}}', '{{app_name}}', '{{invoice_id}}', '{{amount}}', '{{reset_link}}'];

export function ServicesManagerView({
  state,
  onSaveServiceConfig,
  onSaveTemplate,
  onDeleteTemplate,
  onRunServiceTest,
}: ServicesManagerViewProps) {
  const [tab, setTab] = useState<ServicesTab>('settings');

  // Templates editor state
  const [tplService, setTplService] = useState<Exclude<ServiceCode, 'PAYPAL'>>('SMS');
  const [tplKey, setTplKey] = useState('');
  const [tplTitle, setTplTitle] = useState('');
  const [tplSubject, setTplSubject] = useState('');
  const [tplBody, setTplBody] = useState('مرحباً {{user_name}}، رمز التحقق الخاص بك في {{app_name}} هو: {{otp_code}}.');
  const [savingTpl, setSavingTpl] = useState(false);

  // Tester state
  const [testService, setTestService] = useState<ServiceCode>('SMS');
  const [testRecipient, setTestRecipient] = useState('+966500000000');
  const [testTemplateId, setTestTemplateId] = useState('');
  const [testUserName, setTestUserName] = useState('أحمد');
  const [testOtp, setTestOtp] = useState('482910');
  const [testAmount, setTestAmount] = useState('25.00');
  const [testResult, setTestResult] = useState<ServiceLogEntry | null>(null);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const livePreview = tplBody
    .replaceAll('{{user_name}}', 'أحمد')
    .replaceAll('{{otp_code}}', '482910')
    .replaceAll('{{app_name}}', 'نظام مكتب محامي')
    .replaceAll('{{invoice_id}}', 'INV-2026-104')
    .replaceAll('{{amount}}', '250.00')
    .replaceAll('{{reset_link}}', 'https://app.example.org/reset/token');

  const handleAddTemplate = async () => {
    setError(null);
    if (!tplKey.trim() || !tplTitle.trim() || !tplBody.trim()) {
      setError('يرجى تعبئة مفتاح القالب والعنوان ونص الرسالة.');
      return;
    }
    setSavingTpl(true);
    try {
      await onSaveTemplate({
        serviceCode: tplService,
        templateKey: tplKey.trim(),
        titleAr: tplTitle.trim(),
        subjectAr: tplSubject.trim(),
        bodyAr: tplBody.trim(),
      });
      setTplKey('');
      setTplTitle('');
      setTplSubject('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ القالب.');
    } finally {
      setSavingTpl(false);
    }
  };

  const handleTest = async () => {
    setError(null);
    setTesting(true);
    try {
      const res = await onRunServiceTest({
        serviceCode: testService,
        recipient: testRecipient,
        templateId: testTemplateId || undefined,
        sampleVars: {
          user_name: testUserName,
          otp_code: testOtp,
          app_name: 'مصنع البرمجيات الذكي',
          amount: testAmount,
        },
      });
      setTestResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تنفيذ الاختبار.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h2 className="text-xl font-bold text-slate-900">الخدمات الجاهزة المدمجة</h2>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          تُضمّن خدمات <bdi dir="ltr" className="font-code">SMS</bdi> و<bdi dir="ltr" className="font-code">Email</bdi> و<bdi dir="ltr" className="font-code">WhatsApp</bdi> و<bdi dir="ltr" className="font-code">PayPal</bdi> تلقائياً مع لوحات الإعدادات والقوالب وأداة الاختبار التشخيصية.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
        {(
          [
            { id: 'settings', label: 'إعدادات الخدمات' },
            { id: 'templates', label: `قوالب الخدمات (${state.serviceTemplates.length})` },
            { id: 'tester', label: 'اختبار الخدمات' },
          ] as Array<{ id: ServicesTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setError(null);
            }}
            className={`whitespace-nowrap rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'bg-white text-indigo-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid gap-4 md:grid-cols-2">
          {state.serviceConfigs.map((cfg) => (
            <div key={cfg.serviceCode} className="space-y-4 border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{cfg.displayNameAr}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600">{cfg.descriptionAr}</p>
                </div>
                <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={cfg.isEnabled}
                    onChange={(e) =>
                      void onSaveServiceConfig(cfg.serviceCode, {
                        isEnabled: e.target.checked,
                        mode: cfg.mode,
                        activeProvider: cfg.activeProvider,
                        publicConfig: cfg.publicConfig,
                      })
                    }
                    className="h-4 w-4 accent-indigo-700"
                  />
                  <span>{cfg.isEnabled ? 'مفعّلة' : 'معطلة'}</span>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600">المزود</label>
                  <select
                    value={cfg.activeProvider}
                    onChange={(e) =>
                      void onSaveServiceConfig(cfg.serviceCode, {
                        isEnabled: cfg.isEnabled,
                        mode: cfg.mode,
                        activeProvider: e.target.value,
                        publicConfig: cfg.publicConfig,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-code text-xs text-slate-900"
                  >
                    {cfg.supportedProviders.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600">وضع التشغيل</label>
                  <select
                    value={cfg.mode}
                    onChange={(e) =>
                      void onSaveServiceConfig(cfg.serviceCode, {
                        isEnabled: cfg.isEnabled,
                        mode: e.target.value as 'SANDBOX' | 'LIVE',
                        activeProvider: cfg.activeProvider,
                        publicConfig: cfg.publicConfig,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="SANDBOX">وضع التجربة (Sandbox)</option>
                    <option value="LIVE">وضع الإنتاج (Live)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  آخر اختبار: {cfg.lastTestedAt ? formatDateTimeAr(cfg.lastTestedAt) : 'لم يُختبر بعد'}
                </span>
                <span className={cfg.lastTestStatus === 'SUCCESS' ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
                  {cfg.lastTestStatus === 'SUCCESS' ? 'ناجح' : cfg.lastTestStatus === 'FAILED' ? 'فشل' : 'جاهز للفحص'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'templates' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 border border-slate-200 bg-white p-5 lg:col-span-7">
            <h3 className="text-sm font-bold text-slate-900">إنشاء قالب رسالة ديناميكي</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">القناة</label>
                <select
                  value={tplService}
                  onChange={(e) => setTplService(e.target.value as Exclude<ServiceCode, 'PAYPAL'>)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="SMS">SMS</option>
                  <option value="EMAIL">Email</option>
                  <option value="WHATSAPP">WhatsApp</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">مفتاح القالب (إنجليزي)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={tplKey}
                  onChange={(e) => setTplKey(e.target.value)}
                  placeholder="order_confirmed"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-start font-code text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">عنوان القالب بالعربية</label>
                <input
                  type="text"
                  value={tplTitle}
                  onChange={(e) => setTplTitle(e.target.value)}
                  placeholder="تأكيد الطلب الجديد"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              {tplService === 'EMAIL' && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600">عنوان رسالة البريد</label>
                  <input
                    type="text"
                    value={tplSubject}
                    onChange={(e) => setTplSubject(e.target.value)}
                    placeholder="إشعار من {{app_name}}"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-600">نص القالب (المتغيرات المتاحة)</label>
              <div className="flex flex-wrap gap-1.5">
                {PLACEHOLDER_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setTplBody((prev) => `${prev} ${chip}`)}
                    className="rounded border border-slate-300 bg-slate-50 px-2 py-1 font-code text-[11px] text-slate-700 hover:border-indigo-400 hover:text-indigo-800"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <textarea
                rows={4}
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-7 text-slate-900"
              />
            </div>

            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-medium text-slate-500">معاينة حية بالعربية:</p>
              <p className="mt-1.5 rounded bg-slate-50 p-3 text-sm leading-6 text-slate-800">
                {livePreview}
              </p>
            </div>

            <button
              type="button"
              disabled={savingTpl}
              onClick={() => void handleAddTemplate()}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
            >
              <Plus className="h-4 w-4" />
              <span>{savingTpl ? 'جاري الحفظ...' : 'حفظ القالب'}</span>
            </button>
          </div>

          <div className="space-y-3 lg:col-span-5">
            {state.serviceTemplates.map((tpl) => (
              <div key={tpl.id} className="space-y-2 border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-indigo-700">
                      {tpl.serviceCode} · v{tpl.version}
                    </p>
                    <h4 className="text-sm font-bold text-slate-900">{tpl.titleAr}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteTemplate(tpl.id)}
                    className="text-slate-400 hover:text-rose-700"
                    title="حذف القالب"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-xs leading-6 text-slate-600">{tpl.bodyAr}</p>
                <p className="font-code text-[11px] text-slate-400">
                  {tpl.templateKey}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'tester' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 border border-slate-200 bg-white p-5 lg:col-span-6">
            <h3 className="text-sm font-bold text-slate-900">أداة اختبار وتشخيص الخدمات (وضع Sandbox)</h3>
            <p className="text-xs leading-6 text-slate-500">
              تتحقق الأداة من صلاحية إعدادات المزود وعملية استبدال المتغيرات داخل القالب وتُسجل الاستجابة المنقحة دون إرسال رسائل أو خصم مبالغ حقيقية.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">الخدمة المستهدفة</label>
                <select
                  value={testService}
                  onChange={(e) => setTestService(e.target.value as ServiceCode)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="SMS">SMS</option>
                  <option value="EMAIL">Email</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="PAYPAL">PayPal</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">
                  {testService === 'EMAIL' ? 'البريد الإلكتروني للاختبار' : testService === 'PAYPAL' ? 'معرف الطلب التجريبي' : 'رقم الهاتف (E.164)'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-start font-code text-sm text-slate-900"
                />
              </div>
            </div>

            {testService !== 'PAYPAL' ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600">القالب</label>
                  <select
                    value={testTemplateId}
                    onChange={(e) => setTestTemplateId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                  >
                    <option value="">القالب الافتراضي</option>
                    {state.serviceTemplates
                      .filter((t) => t.serviceCode === testService)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.titleAr}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600">user_name</label>
                  <input
                    type="text"
                    value={testUserName}
                    onChange={(e) => setTestUserName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600">otp_code</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={testOtp}
                    onChange={(e) => setTestOtp(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-start font-code text-xs text-slate-900"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">قيمة الاختبار (USD)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={testAmount}
                  onChange={(e) => setTestAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-start font-code text-sm text-slate-900"
                />
              </div>
            )}

            <button
              type="button"
              disabled={testing}
              onClick={() => void handleTest()}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Send className="h-4 w-4" />
              <span>{testing ? 'جاري الفحص...' : 'تشغيل الفحص التشخيصي'}</span>
            </button>
          </div>

          <div className="space-y-4 lg:col-span-6">
            {testResult && (
              <div className="border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                  <span className="font-semibold text-emerald-700">
                    HTTP {testResult.httpStatus} · {testResult.latencyMs} ms
                  </span>
                  <span className="text-slate-500">{testResult.serviceCode} / {testResult.provider}</span>
                </div>
                <div className="p-4 text-sm text-slate-800">
                  <p className="text-xs font-medium text-slate-500">المعاينة الناتجة:</p>
                  <p className="mt-1">{testResult.renderedPreviewAr}</p>
                </div>
                <pre className="font-code overflow-auto bg-slate-950 p-4 text-xs leading-6 text-slate-100">
                  {JSON.stringify(testResult.sanitizedResponse, null, 2)}
                </pre>
              </div>
            )}

            <div className="border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-700">
                سجل الفحوصات الأخيرة ({state.serviceLogs.length})
              </div>
              {state.serviceLogs.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">لا توجد فحوصات منفذة بعد.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {state.serviceLogs.slice(0, 6).map((l) => (
                    <div key={l.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <span className="font-medium text-slate-800">
                        {l.serviceCode} · {l.recipientMasked}
                      </span>
                      <span className="text-slate-500 tabular-nums">{formatDateTimeAr(l.createdAt)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
