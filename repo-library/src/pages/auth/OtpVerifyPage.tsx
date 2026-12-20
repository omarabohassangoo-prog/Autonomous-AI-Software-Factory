/**
 * OTP Verification Page (Arabic RTL) with 6-digit code input and resend countdown.
 */
import React, { useEffect, useState } from 'react';
import { AuthCardLayout } from './AuthCardLayout';

export interface OtpVerifyPageProps {
  brandNameAr: string;
  destinationMasked: string;
  resendDelaySeconds?: number;
  onVerify?: (code: string) => Promise<void> | void;
  onResend?: () => Promise<void> | void;
}

export const OtpVerifyPage: React.FC<OtpVerifyPageProps> = ({
  brandNameAr,
  destinationMasked,
  resendDelaySeconds = 60,
  onVerify,
  onResend,
}) => {
  const [code, setCode] = useState<string>('');
  const [secondsLeft, setSecondsLeft] = useState<number>(resendDelaySeconds);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const digitsOnly = code.replace(/\D/g, '');
    if (digitsOnly.length !== 6) {
      setError('يرجى إدخال رمز التحقق المكون من 6 أرقام.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await onVerify?.(digitsOnly);
    } catch {
      setError('رمز التحقق غير صحيح أو انتهت صلاحيته.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async (): Promise<void> => {
    if (secondsLeft > 0) return;
    setError(null);
    try {
      await onResend?.();
      setSecondsLeft(resendDelaySeconds);
    } catch {
      setError('تعذر إعادة إرسال الرمز حاليًا.');
    }
  };

  return (
    <AuthCardLayout
      brandNameAr={brandNameAr}
      titleAr="التحقق من الرمز (OTP)"
      subtitleAr={`أدخل الرمز المرسل إلى ${destinationMasked}`}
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
          <span className="text-xs font-semibold text-[var(--color-text)]">رمز التحقق (6 أرقام)</span>
          <input
            type="text"
            dir="ltr"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] tabular-nums text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-[var(--color-primary)] py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {loading ? 'جارٍ التحقق...' : 'تأكيد الرمز'}
        </button>

        <div className="text-center text-xs text-[var(--color-text-muted)]">
          {secondsLeft > 0 ? (
            <span>
              يمكنك إعادة إرسال الرمز بعد{' '}
              <strong className="tabular-nums text-[var(--color-text)]">{secondsLeft}</strong> ثانية
            </span>
          ) : (
            <button
              type="button"
              onClick={handleResend}
              className="font-semibold text-[var(--color-primary)] hover:underline"
            >
              إعادة إرسال رمز التحقق
            </button>
          )}
        </div>
      </form>
    </AuthCardLayout>
  );
};
