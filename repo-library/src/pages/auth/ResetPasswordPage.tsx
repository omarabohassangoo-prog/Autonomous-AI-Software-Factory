/**
 * Reset Password Page (Arabic RTL) accepting a reset token.
 */
import React, { useState } from 'react';
import { AuthCardLayout } from './AuthCardLayout';

export interface ResetPasswordPageProps {
  brandNameAr: string;
  token: string;
  onResetPassword?: (token: string, newPassword: string) => Promise<void> | void;
  onNavigate?: (path: string) => void;
}

export const ResetPasswordPage: React.FC<ResetPasswordPageProps> = ({
  brandNameAr,
  token,
  onResetPassword,
  onNavigate,
}) => {
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!token.trim()) {
      setError('رمز إعادة التعيين غير صالح أو منتهي الصلاحية.');
      return;
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError('كلمة المرور يجب أن تتكون من 8 أحرف وتتضمن حرفًا كبيرًا ورقمًا.');
      return;
    }
    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await onResetPassword?.(token, password);
      setCompleted(true);
    } catch {
      setError('تعذر تحديث كلمة المرور. يرجى طلب رابط استعادة جديد.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardLayout
      brandNameAr={brandNameAr}
      titleAr="تعيين كلمة مرور جديدة"
      subtitleAr="اختر كلمة مرور قوية لم تستخدمها مسبقًا لحماية حسابك."
    >
      {completed ? (
        <div className="space-y-4 text-center">
          <div
            role="status"
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-700"
          >
            تم تحديث كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('/login')}
            className="w-full rounded-lg bg-[var(--color-primary)] py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            الانتقال إلى تسجيل الدخول
          </button>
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
            <span className="text-xs font-semibold text-[var(--color-text)]">كلمة المرور الجديدة</span>
            <input
              type="password"
              dir="ltr"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="8 أحرف على الأقل"
              className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2.5 text-end text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-text)]">تأكيد كلمة المرور</span>
            <input
              type="password"
              dir="ltr"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="أعد إدخال كلمة المرور"
              className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2.5 text-end text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[var(--color-primary)] py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {loading ? 'جارٍ الحفظ...' : 'حفظ كلمة المرور الجديدة'}
          </button>
        </form>
      )}
    </AuthCardLayout>
  );
};
