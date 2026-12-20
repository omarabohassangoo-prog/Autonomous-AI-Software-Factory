/**
 * Accessible Session Timeout warning modal (Arabic RTL).
 */
import React from 'react';

export interface SessionTimeoutModalProps {
  open: boolean;
  remainingSeconds: number;
  onExtend: () => void;
  onLogout: () => void;
}

export const SessionTimeoutModal: React.FC<SessionTimeoutModalProps> = ({
  open,
  remainingSeconds,
  onExtend,
  onLogout,
}) => {
  if (!open) return null;

  const safeSeconds = Math.max(0, Math.floor(remainingSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-timeout-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <div className="space-y-1">
          <h2 id="session-timeout-title" className="text-lg font-bold text-[var(--color-text)]">
            أوشكت جلستك على الانتهاء
          </h2>
          <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
            لحماية حسابك، سيتم تسجيل الخروج تلقائيًا بعد انتهاء المهلة بسبب عدم النشاط.
          </p>
        </div>

        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 py-3 text-center font-mono text-2xl font-bold tabular-nums text-amber-700">
          {formatted}
        </p>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExtend}
            className="flex-1 rounded-lg bg-[var(--color-primary)] py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            تمديد الجلسة
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex-1 rounded-lg border border-[var(--color-border)] py-2.5 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-surface-alt)]"
          >
            تسجيل الخروج
          </button>
        </div>
      </div>
    </div>
  );
};
