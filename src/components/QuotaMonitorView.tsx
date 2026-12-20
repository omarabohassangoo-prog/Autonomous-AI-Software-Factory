import { RefreshCw, ShieldAlert } from 'lucide-react';
import type { FactoryStateSnapshot } from '../types/factory';
import { formatDateTimeAr } from '../lib/format';

interface QuotaMonitorViewProps {
  state: FactoryStateSnapshot;
  onToggleSlot: (slotId: string, enabled: boolean) => Promise<void>;
  onResetSlot: (slotId: string) => Promise<void>;
  onToggleSimulate429: (enabled: boolean) => Promise<void>;
}

export function QuotaMonitorView({
  state,
  onToggleSlot,
  onResetSlot,
  onToggleSimulate429,
}: QuotaMonitorViewProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">مراقبة الحصص والتبديل التلقائي</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            يعترض هذا الموجه كافة استدعاءات الوكلاء؛ وعند حدوث خطأ <bdi dir="ltr" className="font-code">429</bdi> أو استنفاد الحصة يحفظ نقطة التقدم فوراً وينتقل للنموذج الاحتياطي دون كسر العقد.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onToggleSimulate429(!state.simulateNext429)}
          className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${
            state.simulateNext429
              ? 'border-amber-400 bg-amber-100 text-amber-950'
              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          <span>
            {state.simulateNext429
              ? 'اختبار 429 مفعّل للمشروع القادم'
              : 'تفعيل اختبار محاكاة خطأ 429'}
          </span>
        </button>
      </div>

      {/* Tier 1-4 provider slots */}
      <div className="grid gap-4 md:grid-cols-2">
        {state.quotaSlots.map((slot) => {
          const rpmPct = slot.rpmLimit > 0 ? Math.min(100, Math.round((slot.rpmUsed / slot.rpmLimit) * 100)) : 0;
          const tpmPct = slot.tpmLimit > 0 ? Math.min(100, Math.round((slot.tpmUsed / slot.tpmLimit) * 100)) : 0;
          const rpdPct = slot.rpdLimit > 0 ? Math.min(100, Math.round((slot.rpdUsed / slot.rpdLimit) * 100)) : 0;

          return (
            <div key={slot.id} className="space-y-4 border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">{slot.labelAr}</p>
                  <h3 className="mt-1 font-code text-sm font-semibold text-slate-900">
                    {slot.keySlotAlias}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    <bdi dir="ltr" className="font-code">{slot.provider} / {slot.model}</bdi>
                    {' · '}
                    {slot.isLiveBackend ? 'متصل بمحرك المصنع' : 'منفذ توسعة مستقبلي'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      slot.breakerState === 'CLOSED'
                        ? 'text-emerald-700'
                        : slot.breakerState === 'OPEN'
                          ? 'text-amber-700'
                          : 'text-indigo-700'
                    }`}
                  >
                    {slot.breakerState === 'CLOSED'
                      ? 'سليم'
                      : slot.breakerState === 'OPEN'
                        ? 'تبريد مؤقت'
                        : 'اختبار'}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="mb-1 flex justify-between text-slate-600 tabular-nums">
                    <span>الطلبات في الدقيقة (RPM)</span>
                    <span>{slot.rpmUsed} / {slot.rpmLimit}</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100">
                    <div
                      className={`h-full ${rpmPct >= 85 ? 'bg-amber-600' : 'bg-indigo-700'}`}
                      style={{ width: `${rpmPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-slate-600 tabular-nums">
                    <span>الرموز في الدقيقة (TPM)</span>
                    <span>{slot.tpmUsed.toLocaleString('en-US')} / {slot.tpmLimit.toLocaleString('en-US')}</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100">
                    <div
                      className={`h-full ${tpmPct >= 80 ? 'bg-amber-600' : 'bg-indigo-700'}`}
                      style={{ width: `${tpmPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-slate-600 tabular-nums">
                    <span>الاستخدام اليومي (RPD)</span>
                    <span>{slot.rpdUsed} / {slot.rpdLimit}</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100">
                    <div
                      className={`h-full ${rpdPct >= 90 ? 'bg-rose-600' : 'bg-slate-600'}`}
                      style={{ width: `${rpdPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={slot.isEnabled}
                    disabled={!slot.isLiveBackend}
                    onChange={(e) => void onToggleSlot(slot.id, e.target.checked)}
                    className="h-4 w-4 accent-indigo-700"
                  />
                  <span>{slot.isEnabled ? 'مفعّل في المسار' : 'معطّل'}</span>
                </label>

                <button
                  type="button"
                  onClick={() => void onResetSlot(slot.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>إعادة ضبط القاطع</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Failover event history */}
      <section className="space-y-3">
        <h3 className="text-base font-semibold text-slate-900">
          سجل أحداث التبديل التلقائي ({state.failoverEvents.length})
        </h3>
        {state.failoverEvents.length === 0 ? (
          <div className="border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
            لم يتم تسجيل أي حدث تبديل تلقائي بعد. يمكنك الضغط على «تفعيل اختبار محاكاة خطأ 429» بالأعلى ثم تشغيل مشروع لتجربة الانتقال السلس بين النماذج مباشرة.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 bg-white">
            <table className="w-full min-w-[780px] border-collapse text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-4 py-3 text-start">الوقت</th>
                  <th className="px-4 py-3 text-start">المشروع / المرحلة</th>
                  <th className="px-4 py-3 text-start">السبب</th>
                  <th className="px-4 py-3 text-start">مسار التحويل</th>
                  <th className="px-4 py-3 text-start">الرسالة</th>
                  <th className="px-4 py-3 text-start">العقد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {state.failoverEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTimeAr(ev.occurredAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {ev.projectNameAr} · <bdi dir="ltr" className="font-code">{ev.stageId}</bdi>
                    </td>
                    <td className="px-4 py-3 font-code text-amber-800">{ev.triggerCode}</td>
                    <td className="px-4 py-3 font-code text-slate-700 whitespace-nowrap">
                      {ev.fromModel} → {ev.toModel}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{ev.uiMessageAr}</td>
                    <td className="px-4 py-3 font-semibold whitespace-nowrap">
                      <span className={ev.contractIntact && (ev.specAnnexLockIntact ?? true) ? 'text-emerald-700' : 'text-amber-700'}>
                        {ev.contractIntact && (ev.specAnnexLockIntact ?? true) ? 'العقد والملحق سليمان' : 'يحتاج مراجعة'}
                      </span>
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
