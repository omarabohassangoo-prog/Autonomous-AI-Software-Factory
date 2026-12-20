/**
 * Registration Page (Arabic RTL) with password strength validation and terms consent.
 */
import React, { useState } from 'react';
import { AuthCardLayout } from './AuthCardLayout';

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  acceptedTerms: boolean;
}

export interface RegisterPageProps {
  brandNameAr: string;
  onRegister?: (payload: RegisterPayload) => Promise<void> | void;
  onNavigate?: (path: string) => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({
  brandNameAr,
  onRegister,
  onNavigate,
}) => {
  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (fullName.trim().length < 2) {
      setError('يرجى إدخال الاسم الكامل.');
      return;
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email.trim())) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError('كلمة المرور يجب أن تكون 8 أحرف على الأقل وتتضمن حرفًا كبيرًا ورقمًا.');
      return;
    }
    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    if (!acceptedTerms) {
      setError('يجب الموافقة على شروط الاستخدام وسياسة الخصوصية للمتابعة.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await onRegister?.({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        acceptedTerms,
      });
    } catch {
      setError('تعذر إنشاء الحساب حاليًا. يرجى المحاولة لاحقًا.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardLayout
      brandNameAr={brandNameAr}
      titleAr="إنشاء حساب جديد"
      subtitleAr="ابدأ استخدام المنصة بخطوات سريعة وآمنة."
      footer={
        <span>
          لديك حساب بالفعل؟{' '}
          <button
            type="button"
            onClick={() => onNavigate?.('/login')}
            className="font-semibold text-[var(--color-primary)] hover:underline"
          >
            تسجيل الدخول
          </button>
        </span>
      }
    >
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
          <span className="text-xs font-semibold text-[var(--color-text)]">الاسم الكامل</span>
          <input
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="سارة العتيبي"
            className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </label>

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

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[var(--color-text)]">كلمة المرور</span>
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

        <label className="flex items-start gap-2 text-xs text-[var(--color-text-muted)]">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[var(--color-border)]"
          />
          <span>
            أوافق على{' '}
            <button
              type="button"
              onClick={() => onNavigate?.('/terms')}
              className="font-semibold text-[var(--color-primary)] hover:underline"
            >
              شروط الاستخدام
            </button>{' '}
            و
            <button
              type="button"
              onClick={() => onNavigate?.('/privacy')}
              className="font-semibold text-[var(--color-primary)] hover:underline"
            >
              سياسة الخصوصية
            </button>
            .
          </span>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-[var(--color-primary)] py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {loading ? 'جارٍ إنشاء الحساب...' : 'إنشاء الحساب'}
        </button>
      </form>
    </AuthCardLayout>
  );
};
