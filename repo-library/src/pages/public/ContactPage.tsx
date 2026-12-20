/**
 * Contact Page (Arabic RTL) with client-side validation and submit state handling.
 */
import React, { useState } from 'react';

export interface ContactSubmission {
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

export interface ContactPageProps {
  supportEmail?: string;
  supportPhone?: string;
  officeAddressAr?: string;
  onSubmit?: (payload: ContactSubmission) => Promise<void> | void;
}

type FieldErrors = Partial<Record<keyof ContactSubmission, string>>;

function validateContact(values: ContactSubmission): FieldErrors {
  const errors: FieldErrors = {};
  if (values.fullName.trim().length < 2) {
    errors.fullName = 'يرجى إدخال الاسم الكامل (حرفان على الأقل).';
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(values.email.trim())) {
    errors.email = 'يرجى إدخال بريد إلكتروني صحيح.';
  }
  if (values.phone.trim().length > 0 && values.phone.trim().length < 7) {
    errors.phone = 'يرجى إدخال رقم هاتف صحيح أو ترك الحقل فارغًا.';
  }
  if (values.subject.trim().length < 3) {
    errors.subject = 'يرجى كتابة عنوان واضح للرسالة.';
  }
  if (values.message.trim().length < 10) {
    errors.message = 'يرجى كتابة تفاصيل كافية (10 أحرف على الأقل).';
  }
  return errors;
}

export const ContactPage: React.FC<ContactPageProps> = ({
  supportEmail = 'support@example.com',
  supportPhone = '+966 11 000 0000',
  officeAddressAr = 'الرياض، المملكة العربية السعودية',
  onSubmit,
}) => {
  const [values, setValues] = useState<ContactSubmission>({
    fullName: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleChange = (field: keyof ContactSubmission, value: string): void => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setSubmitError(null);
  };

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const validationErrors = validateContact(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmit?.({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        subject: values.subject.trim(),
        message: values.message.trim(),
      });
      setSubmitted(true);
      setValues({ fullName: '', email: '', phone: '', subject: '', message: '' });
    } catch {
      setSubmitError('تعذر إرسال الرسالة في الوقت الحالي. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="mx-auto w-full max-w-5xl space-y-8 py-6 sm:py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">تواصل معنا</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          نستقبل استفساراتكم الفنية والتجارية ونرد خلال يوم عمل واحد.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <aside className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <h2 className="text-base font-bold text-[var(--color-text)]">قنوات التواصل المباشر</h2>
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-xs text-[var(--color-text-muted)]">البريد الإلكتروني</dt>
              <dd dir="ltr" className="mt-0.5 text-end font-medium text-[var(--color-text)]">
                {supportEmail}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--color-text-muted)]">الهاتف</dt>
              <dd dir="ltr" className="mt-0.5 text-end font-medium tabular-nums text-[var(--color-text)]">
                {supportPhone}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--color-text-muted)]">العنوان</dt>
              <dd className="mt-0.5 font-medium text-[var(--color-text)]">{officeAddressAr}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--color-text-muted)]">ساعات العمل</dt>
              <dd className="mt-0.5 font-medium text-[var(--color-text)]">
                الأحد – الخميس، 9:00 صباحًا – 5:00 مساءً
              </dd>
            </div>
          </dl>
        </aside>

        <form
          onSubmit={handleFormSubmit}
          noValidate
          className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 lg:col-span-2"
        >
          {submitted && (
            <div
              role="status"
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700"
            >
              تم استلام رسالتك بنجاح. سيتواصل معك فريق الدعم في أقرب وقت.
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700"
            >
              {submitError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-text)]">الاسم الكامل *</span>
              <input
                type="text"
                value={values.fullName}
                onChange={(e) => handleChange('fullName', e.target.value)}
                className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                placeholder="أحمد محمد"
              />
              {errors.fullName && (
                <span className="block text-xs text-red-600">{errors.fullName}</span>
              )}
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-text)]">البريد الإلكتروني *</span>
              <input
                type="email"
                dir="ltr"
                value={values.email}
                onChange={(e) => handleChange('email', e.target.value)}
                className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-end text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                placeholder="name@company.com"
              />
              {errors.email && <span className="block text-xs text-red-600">{errors.email}</span>}
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-text)]">رقم الهاتف</span>
              <input
                type="tel"
                dir="ltr"
                value={values.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-end text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                placeholder="+966 5X XXX XXXX"
              />
              {errors.phone && <span className="block text-xs text-red-600">{errors.phone}</span>}
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-text)]">موضوع الرسالة *</span>
              <input
                type="text"
                value={values.subject}
                onChange={(e) => handleChange('subject', e.target.value)}
                className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
                placeholder="طلب عرض سعر أو دعم فني"
              />
              {errors.subject && (
                <span className="block text-xs text-red-600">{errors.subject}</span>
              )}
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-text)]">نص الرسالة *</span>
            <textarea
              rows={5}
              value={values.message}
              onChange={(e) => handleChange('message', e.target.value)}
              className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
              placeholder="اكتب تفاصيل استفسارك هنا..."
            />
            {errors.message && (
              <span className="block text-xs text-red-600">{errors.message}</span>
            )}
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? 'جارٍ الإرسال...' : 'إرسال الرسالة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
