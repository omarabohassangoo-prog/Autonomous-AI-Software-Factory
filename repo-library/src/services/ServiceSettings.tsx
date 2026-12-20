import { useState } from 'react';
import type { ServiceCode, ServiceConfig, ServiceMode } from './service.types.js';

export interface ServiceSettingsProps {
  configs: ReadonlyArray<ServiceConfig>;
  onSave: (code: ServiceCode, patch: { isEnabled: boolean; mode: ServiceMode; activeProvider: string; publicConfig: Record<string, string> }) => Promise<void>;
}

export function ServiceSettings({ configs, onSave }: ServiceSettingsProps) {
  const [drafts, setDrafts] = useState<Record<string, ServiceConfig>>({});
  const [savingCode, setSavingCode] = useState<ServiceCode | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const getDraft = (cfg: ServiceConfig) => drafts[cfg.serviceCode] ?? cfg;
  const patchDraft = (cfg: ServiceConfig, patch: Partial<ServiceConfig>) => {
    setDrafts((prev) => ({ ...prev, [cfg.serviceCode]: { ...getDraft(cfg), ...patch } }));
  };

  return (
    <div dir="rtl" className="space-y-5">
      {feedback && <div role="status" className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">{feedback}</div>}
      <div className="grid gap-4 md:grid-cols-2">
        {configs.map((cfg) => {
          const d = getDraft(cfg);
          return (
            <section key={cfg.serviceCode} className="space-y-4 border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="text-base font-bold text-slate-900">{cfg.displayNameAr}</h3><p className="text-xs text-slate-600">{cfg.descriptionAr}</p></div>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" checked={d.isEnabled} onChange={(e) => patchDraft(cfg, { isEnabled: e.target.checked })} className="h-4 w-4 accent-indigo-700" />
                  <span>{d.isEnabled ? 'مفعّلة' : 'معطلة'}</span>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <select value={d.activeProvider} onChange={(e) => patchDraft(cfg, { activeProvider: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">{cfg.supportedProviders.map((p) => <option key={p} value={p}>{p}</option>)}</select>
                <select value={d.mode} onChange={(e) => patchDraft(cfg, { mode: e.target.value as ServiceMode })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs"><option value="SANDBOX">تجريبية (Sandbox)</option><option value="LIVE">إنتاجية (Live)</option></select>
              </div>
              <button type="button" disabled={savingCode === cfg.serviceCode} onClick={async () => { setSavingCode(cfg.serviceCode); await onSave(cfg.serviceCode, { isEnabled: d.isEnabled, mode: d.mode, activeProvider: d.activeProvider, publicConfig: { ...d.publicConfig } }); setFeedback(`تم حفظ إعدادات ${cfg.displayNameAr}.`); setSavingCode(null); }} className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">حفظ الإعدادات</button>
            </section>
          );
        })}
      </div>
    </div>
  );
}
