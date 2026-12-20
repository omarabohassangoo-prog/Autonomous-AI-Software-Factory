/**
 * Login Page (Arabic RTL) wired to validation and optional cookie-consent awareness.
 */
import React, { useState } from 'react';
import { AuthCardLayout } from './AuthCardLayout';

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface LoginPageProps {
  brandNameAr: string;
  onLogin?: (payload: LoginPayload) => Promise<void> | void;
  onNavigate?: (path: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  brandNameAr,
  onLogin,
  onNavigate,
}) => {
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [rememberMe, setRememberMe] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email.trim())) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (password.length < 8) {
      setError('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await onLogin?.({ email: email.trim(), password, rememberMe });
    } catch {
      setError('بيانات الدخول غير صحيحة أو تعذر الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardLayout
      brandNameAr={brandNameAr}
      titleAr="تسجيل الدخول"
      subtitleAr="أدخل بيانات حسابك للوصول إلى لوحة التحكم."
      footer={
        <span>
          ليس لديك حساب؟{' '}
          <button
            type="button"
            onClick={() => onNavigate?.('/register')}
            className="font-semibold text-[var(--color-primary)] hover:underline"
          >
            إنشاء حساب جديد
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
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2.5 text-end text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </label>

        <div className="flex items-center justify-between gap-2 text-xs">
          <label className="flex items-center gap-2 text-[var(--color-text-muted)]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--color-border)]"
            />
            <span>تذكرني على هذا الجهاز</span>
          </label>

          <button
            type="button"
            onClick={() => onNavigate?.('/forgot-password')}
            className="font-semibold text-[var(--color-primary)] hover:underline"
          >
            نسيت كلمة المرور؟
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-[var(--color-primary)] py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {loading ? 'جارٍ التحقق...' : 'دخول'}
        </button>
      </form>
    </AuthCardLayout>
  );
};
