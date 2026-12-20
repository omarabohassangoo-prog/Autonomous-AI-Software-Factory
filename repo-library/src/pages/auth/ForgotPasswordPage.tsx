/**
 * Forgot Password Page (Arabic RTL).
 */
import React, { useState } from 'react';
import { AuthCardLayout } from './AuthCardLayout';

export interface ForgotPasswordPageProps {
  brandNameAr: string;
  onRequestReset?: (email: string) => Promise<void> | void;
  onNavigate?: (path: string) => void;
}

export const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({
  brandNameAr,
  onRequestReset,
  onNavigate,
}) => {
  const [email, setEmail] = useState<string>('');
  const [sent, setSent] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email.trim())) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await onRequestReset?.(email.trim());
      setSent(true);
    } catch {
      setError('تعذر إرسال رابط الاستعادة. يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardLayout
      brandNameAr={brandNameAr}
      titleAr="استعادة كلمة المرور"
      subtitleAr="أدخل بريدك الإلكتروني وسنرسل لك رابطًا لإعادة تعيين كلمة المرور."
      footer={
        <button
          type="button"
          onClick={() => onNavigate?.('/login')}
          className="font-semibold text-[var(--color-primary)] hover:underline"
        >
          العودة إلى تسجيل الدخول
        </button>
      }
    >
      {sent ? (
        <div
          role="status"
          className="space-y-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-center text-sm text-emerald-700"
        >
          <p className="font-semibold">تم إرسال رابط الاستعادة</p>
          <p className="text-xs">
            إذا كان البريد الإلكتروني مسجلًا لدينا، فستصلك رسالة تحتوي على التعليمات خلال دقائق.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-text)]">البريد الإلكتروني</span>
            <input
              type="email"
              dir="ltr"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2.5 text-end text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[var(--color-primary)] py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {loading ? 'جارٍ الإرسال...' : 'إرسال رابط الاستعادة'}
          </button>
        </form>
      )}
    </AuthCardLayout>
  );
};
