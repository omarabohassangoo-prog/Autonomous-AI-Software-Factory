/**
 * Shared Profile Settings Page (Arabic RTL).
 */
import React, { useState } from 'react';

export interface ProfileData {
  fullName: string;
  email: string;
  phone: string;
  jobTitleAr: string;
  preferredLocale: 'ar' | 'en';
}

export interface ProfileSettingsPageProps {
  initialProfile: ProfileData;
  onSave?: (profile: ProfileData) => Promise<void> | void;
}

export const ProfileSettingsPage: React.FC<ProfileSettingsPageProps> = ({
  initialProfile,
  onSave,
}) => {
  const [profile, setProfile] = useState<ProfileData>(initialProfile);
  const [saving, setSaving] = useState<boolean>(false);
  const [saved, setSaved] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (profile.fullName.trim().length < 2) {
      setError('يرجى إدخال اسم كامل صالح.');
      return;
    }
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await onSave?.(profile);
      setSaved(true);
    } catch {
      setError('تعذر حفظ التعديلات. يرجى المحاولة لاحقًا.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div dir="rtl" className="mx-auto w-full max-w-3xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-[var(--color-text)]">إعدادات الملف الشخصي</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          حدّث بيانات حسابك وتفضيلات اللغة والتواصل.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
      >
        {saved && (
          <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-700">
            تم حفظ بيانات الملف الشخصي بنجاح.
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-text)]">الاسم الكامل</span>
            <input
              type="text"
              value={profile.fullName}
              onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
              className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-text)]">المسمى الوظيفي</span>
            <input
              type="text"
              value={profile.jobTitleAr}
              onChange={(e) => setProfile({ ...profile, jobTitleAr: e.target.value })}
              className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-text)]">البريد الإلكتروني</span>
            <input
              type="email"
              dir="ltr"
              value={profile.email}
              disabled
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-3 py-2 text-end text-sm text-[var(--color-text-muted)]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-text)]">رقم الجوال</span>
            <input
              type="tel"
              dir="ltr"
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              className="w-full rounded-lg border border-[var(--color-border)] bg-transparent px-3 py-2 text-end text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[var(--color-text)]">اللغة المفضلة</span>
          <select
            value={profile.preferredLocale}
            onChange={(e) =>
              setProfile({
                ...profile,
                preferredLocale: e.target.value === 'en' ? 'en' : 'ar',
              })
            }
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
          >
            <option value="ar">العربية (RTL)</option>
            <option value="en">English (LTR)</option>
          </select>
        </label>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}
          </button>
        </div>
      </form>
    </div>
  );
};
