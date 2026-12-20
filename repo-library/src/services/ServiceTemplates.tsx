import { useMemo, useState } from 'react';
import type { MessageServiceCode, ServiceTemplate, TemplateUpsertInput } from './service.types.js';
import { extractPlaceholders, renderTemplateString } from './templates.service.js';

export function ServiceTemplates({ templates, onSaveTemplate, onDeleteTemplate }: { templates: ReadonlyArray<ServiceTemplate>; onSaveTemplate: (input: TemplateUpsertInput) => Promise<void>; onDeleteTemplate: (id: string) => Promise<void> }) {
  const [serviceCode, setServiceCode] = useState<MessageServiceCode>('SMS');
  const [templateKey, setTemplateKey] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [bodyAr, setBodyAr] = useState('مرحباً {{user_name}}، رمز التحقق هو: {{otp_code}}');
  const placeholders = useMemo(() => extractPlaceholders(bodyAr), [bodyAr]);
  const preview = useMemo(() => renderTemplateString(bodyAr, { user_name: 'أحمد', otp_code: '482910', app_name: 'المنصة' }).rendered, [bodyAr]);

  return (
    <div dir="rtl" className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={async (e) => { e.preventDefault(); await onSaveTemplate({ serviceCode, templateKey, titleAr, bodyAr }); setTemplateKey(''); setTitleAr(''); }} className="space-y-3 border border-slate-200 bg-white p-5 lg:col-span-5">
        <h3 className="text-base font-bold text-slate-900">إضافة / تعديل قالب رسالة</h3>
        <select value={serviceCode} onChange={(e) => setServiceCode(e.target.value as MessageServiceCode)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"><option value="SMS">SMS</option><option value="EMAIL">Email</option><option value="WHATSAPP">WhatsApp</option></select>
        <input type="text" dir="ltr" value={templateKey} onChange={(e) => setTemplateKey(e.target.value)} placeholder="auth_otp" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
        <input type="text" value={titleAr} onChange={(e) => setTitleAr(e.target.value)} placeholder="عنوان القالب بالعربية" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
        <textarea rows={4} value={bodyAr} onChange={(e) => setBodyAr(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
        <p className="text-xs text-slate-600">المتغيرات: <span className="font-mono text-indigo-700" dir="ltr">{placeholders.join(', ') || '—'}</span></p>
        <p className="border border-slate-200 bg-slate-50 p-2 text-xs text-slate-700">معاينة: {preview}</p>
        <button type="submit" className="min-h-[40px] w-full rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white">حفظ القالب</button>
      </form>
      <div className="divide-y divide-slate-200 border border-slate-200 bg-white lg:col-span-7">
        {templates.map((t) => (
          <div key={t.id} className="space-y-1 p-4 text-xs">
            <div className="flex justify-between"><strong>{t.titleAr} ({t.serviceCode})</strong><button type="button" onClick={() => void onDeleteTemplate(t.id)} className="text-rose-700 hover:underline">حذف</button></div>
            <p className="text-slate-600">{t.bodyAr}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
