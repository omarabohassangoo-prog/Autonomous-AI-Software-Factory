/**
 * Two-Factor Authentication (2FA) Challenge Page supporting TOTP and recovery codes.
 */
import React, { useState } from 'react';
import { AuthCardLayout } from './AuthCardLayout';

export interface TwoFactorPageProps {
  brandNameAr: string;
  onVerifyTotp?: (code: string, trustDevice: boolean) => Promise<void> | void;
  onVerifyRecoveryCode?: (recoveryCode: string) => Promise<void> | void;
}

export const TwoFactorPage: React.FC<TwoFactorPageProps> = ({
  brandNameAr,
  onVerifyTotp,
  onVerifyRecoveryCode,
}) => {
  const [mode, setMode] = useState<'totp' | 'recovery'>('totp');
  const [value, setValue] = useState<string>('');
  const [trustDevice, setTrustDevice] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (mode === 'totp') {
      const cleaned = value.replace(/\D/g, '');
      if (cleaned.length !== 6) {
        setError('يرجى إدخال رمز المصادقة المكون من 6 أرقام.');
        return;
      }
      setError(null);
      setLoading(true);
      try {
        await onVerifyTotp?.(cleaned, trustDevice);
      } catch {
        setError('رمز المصادقة غير صحيح.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (value.trim().length < 8) {
      setError('يرجى إدخال رمز استرداد صحيح.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await onVerifyRecoveryCode?.(value.trim());
    } catch {
      setError('رمز الاسترداد غير صحيح أو مستخدم مسبقًا.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardLayout
      brandNameAr={brandNameAr}
      titleAr="المصادقة الثنائية (2FA)"
      subtitleAr={
        mode === 'totp'
          ? 'افتح تطبيق المصادقة وأدخل الرمز الحالي.'
          : 'أدخل أحد رموز الاسترداد الاحتياطية الخاصة بحسابك.'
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
          <span className="text-xs font-semibold text-[var(--color-text)]">
            {mode === 'totp' ? 'رمز التطبيق (6 أرقام)' : 'رمز الاسترداد الاحتياطي'}
          </span>
          <input
            type="text"
            dir="ltr"
            value={value}
            onChange={(e) =>
              setValue(mode === 'totp' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value)
            }
            placeholder={mode === 'totp' ? '000000' : 'XXXX-XXXX-XXXX'}
            className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-4 py-2.5 text-center font-mono text-lg tabular-nums text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </label>

        {mode === 'totp' && (
          <label className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
            <input
              type="checkbox"
              checked={trustDevice}
              onChange={(e) => setTrustDevice(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--color-border)]"
            />
            <span>الوثوق بهذا الجهاز لمدة 30 يومًا</span>
          </label>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-[var(--color-primary)] py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {loading ? 'جارٍ التحقق...' : 'تحقق ومتابعة'}
        </button>

        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'totp' ? 'recovery' : 'totp');
              setValue('');
              setError(null);
            }}
            className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
          >
            {mode === 'totp' ? 'استخدام رمز استرداد احتياطي' : 'العودة إلى رمز تطبيق المصادقة'}
          </button>
        </div>
      </form>
    </AuthCardLayout>
  );
};
