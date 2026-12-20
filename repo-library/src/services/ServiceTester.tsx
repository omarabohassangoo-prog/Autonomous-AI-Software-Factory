import { useState } from 'react';
import type { ServiceCode, ServiceConfig, ServiceLogRecord, ServiceTemplate, ServiceTestRequest } from './service.types.js';

export function ServiceTester({ configs, templates, logs, onRunTest }: { configs: ReadonlyArray<ServiceConfig>; templates: ReadonlyArray<ServiceTemplate>; logs: ReadonlyArray<ServiceLogRecord>; onRunTest: (payload: ServiceTestRequest) => Promise<ServiceLogRecord> }) {
  const [serviceCode, setServiceCode] = useState<ServiceCode>('SMS');
  const [recipient, setRecipient] = useState('+966500000000');
  const [lastResult, setLastResult] = useState<ServiceLogRecord | null>(null);
  const matching = serviceCode === 'PAYPAL' ? [] : templates.filter((t) => t.serviceCode === serviceCode);

  return (
    <div dir="rtl" className="space-y-5">
      <form onSubmit={async (e) => { e.preventDefault(); setLastResult(await onRunTest({ serviceCode, recipient, templateId: matching[0]?.id, sampleVars: { user_name: 'أحمد', otp_code: '482910' } })); }} className="space-y-4 border border-slate-200 bg-white p-5">
        <h3 className="text-base font-bold text-slate-900">اختبار وتشخيص الخدمات</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <select value={serviceCode} onChange={(e) => setServiceCode(e.target.value as ServiceCode)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">{configs.map((c) => <option key={c.serviceCode} value={c.serviceCode}>{c.displayNameAr}</option>)}</select>
          <input type="text" dir="ltr" value={recipient} onChange={(e) => setRecipient(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
        </div>
        <button type="submit" className="min-h-[40px] rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white">تشغيل الاختبار التشخيصي</button>
        {lastResult && <pre dir="ltr" className="overflow-x-auto bg-slate-950 p-4 font-mono text-[11px] text-slate-100">{JSON.stringify(lastResult.sanitizedResponse, null, 2)}</pre>}
      </form>
      <div className="divide-y divide-slate-200 border border-slate-200 bg-white text-xs">
        {logs.map((l) => <div key={l.id} className="flex justify-between px-4 py-2.5"><span className="font-mono">{l.serviceCode} · {l.recipientMasked}</span><span className="font-semibold text-emerald-700">{l.status} ({l.httpStatus})</span></div>)}
      </div>
    </div>
  );
}
