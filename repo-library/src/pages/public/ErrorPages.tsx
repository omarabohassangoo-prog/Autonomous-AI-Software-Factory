/**
 * Standard 404 (Not Found) and 500 (Server Error) pages in Arabic RTL.
 */
import React from 'react';

export interface ErrorPageProps {
  onGoHome?: () => void;
  onRetry?: () => void;
  referenceId?: string;
}

export const NotFoundPage: React.FC<ErrorPageProps> = ({ onGoHome }) => (
  <div dir="rtl" className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-4 py-12 text-center">
    <p className="text-6xl font-bold tabular-nums text-[var(--color-primary)]">404</p>
    <h1 className="text-2xl font-bold text-[var(--color-text)]">الصفحة غير موجودة</h1>
    <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
      تعذر العثور على الصفحة التي تحاول الوصول إليها. ربما تم نقل الرابط أو حذفه أو أن العنوان غير صحيح.
    </p>
    <button
      type="button"
      onClick={onGoHome}
      className="mt-2 rounded-lg bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
    >
      العودة إلى الصفحة الرئيسية
    </button>
  </div>
);

export const ServerErrorPage: React.FC<ErrorPageProps> = ({
  onGoHome,
  onRetry,
  referenceId,
}) => (
  <div dir="rtl" className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-4 py-12 text-center">
    <p className="text-6xl font-bold tabular-nums text-red-600">500</p>
    <h1 className="text-2xl font-bold text-[var(--color-text)]">حدث خطأ غير متوقع في الخادم</h1>
    <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
      واجه النظام مشكلة مؤقتة أثناء معالجة طلبك. يرجى المحاولة مرة أخرى بعد لحظات.
    </p>
    {referenceId && (
      <p className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text-muted)]">
        رقم المرجع: <span dir="ltr" className="font-mono">{referenceId}</span>
      </p>
    )}
    <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          إعادة المحاولة
        </button>
      )}
      <button
        type="button"
        onClick={onGoHome}
        className="rounded-lg border border-[var(--color-border)] px-6 py-2.5 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-surface-alt)]"
      >
        العودة للرئيسية
      </button>
    </div>
  </div>
);

export interface ForbiddenErrorPageProps {
  readonly roleLabelAr?: string;
  readonly ownDashboardPath?: string;
  readonly onGoOwnDashboard?: (path: string) => void;
  readonly onGoPublicHome?: () => void;
}

export const ForbiddenErrorPage: React.FC<ForbiddenErrorPageProps> = ({
  roleLabelAr,
  ownDashboardPath = '/dashboard',
  onGoOwnDashboard,
  onGoPublicHome,
}) => (
  <div dir="rtl" role="alert" className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-4 py-12 text-center">
    <p className="text-6xl font-bold tabular-nums text-rose-700">403</p>
    <h1 className="text-2xl font-bold text-[var(--color-text)]">غير مصرح لك بالوصول إلى هذه اللوحة</h1>
    <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
      {roleLabelAr
        ? `صلاحيات دورك الحالي (${roleLabelAr}) لا تسمح بفتح مسار لوحة تحكم لدور آخر.`
        : 'صلاحيات دورك الحالي لا تسمح بالوصول إلى هذا المسار المحمي.'}
    </p>
    <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
      {onGoOwnDashboard && (
        <button
          type="button"
          onClick={() => onGoOwnDashboard(ownDashboardPath)}
          className="rounded-lg bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          الانتقال إلى لوحة تحكمي
        </button>
      )}
      {onGoPublicHome && (
        <button
          type="button"
          onClick={onGoPublicHome}
          className="rounded-lg border border-[var(--color-border)] px-6 py-2.5 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-surface-alt)]"
        >
          الصفحة الرئيسية العامة
        </button>
      )}
    </div>
  </div>
);
