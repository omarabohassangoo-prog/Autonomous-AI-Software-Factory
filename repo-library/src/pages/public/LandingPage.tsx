/**
 * Landing Page (Arabic RTL, responsive for 320px / 768px / 1280px+).
 * Uses semantic theme tokens from theme.tokens.ts and zero inline hacks.
 */
import React from 'react';

export interface LandingFeatureItem {
  id: string;
  titleAr: string;
  descriptionAr: string;
  metricLabelAr: string;
}

export interface LandingPageProps {
  brandNameAr: string;
  headlineAr?: string;
  subtitleAr?: string;
  features?: ReadonlyArray<LandingFeatureItem>;
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
  onNavigate?: (path: string) => void;
}

const DEFAULT_FEATURES: ReadonlyArray<LandingFeatureItem> = [
  {
    id: 'security',
    titleAr: 'حماية وأمان مؤسسي متكامل',
    descriptionAr: 'إدارة جلسات آمنة، تدوير رموز الوصول، حماية CSRF، وبصمة متصفح تحترم الخصوصية مع مصفوفة صلاحيات RBAC دقيقة.',
    metricLabelAr: 'تشفير وتدقيق كامل',
  },
  {
    id: 'services',
    titleAr: 'محرك خدمات وقوالب ديناميكية',
    descriptionAr: 'موصلات جاهزة للرسائل النصية والبريد الإلكتروني وواتساب ومدفوعات PayPal مع محرر قوالب وبيئة اختبار فورية.',
    metricLabelAr: '4 بوابات جاهزة',
  },
  {
    id: 'rtl',
    titleAr: 'تجربة عربية متجاوبة بالكامل',
    descriptionAr: 'دعم أصيل لاتجاه الكتابة من اليمين إلى اليسار مع خمس سمات لونية وتوافق كامل مع الهواتف والأجهزة اللوحية وسطح المكتب.',
    metricLabelAr: '5 سمات · 3 مقاسات',
  },
  {
    id: 'dashboards',
    titleAr: 'لوحات تحكم قابلة للتوسع',
    descriptionAr: 'لوحات جاهزة للمشرف والعميل وصفحات مشتركة للملف الشخصي والإشعارات والملفات مع قالب ديناميكي لأي دور جديد.',
    metricLabelAr: 'جاهزة للتخصيص',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  brandNameAr,
  headlineAr = 'ابنِ منصتك الرقمية على بنية هندسية جاهزة وموثوقة',
  subtitleAr = 'منظومة برمجية متكاملة تجمع بين الأمان الصارم، إدارة الصلاحيات، الخدمات السحابية، وتجربة المستخدم العربية المتقنة لتسريع إطلاق مشروعك.',
  features = DEFAULT_FEATURES,
  onPrimaryAction,
  onSecondaryAction,
  onNavigate,
}) => {
  const handleStart = (): void => {
    if (onPrimaryAction) {
      onPrimaryAction();
      return;
    }
    onNavigate?.('/register');
  };

  const handlePricing = (): void => {
    if (onSecondaryAction) {
      onSecondaryAction();
      return;
    }
    onNavigate?.('/pricing');
  };

  return (
    <div dir="rtl" className="w-full space-y-16 py-6 sm:py-10">
      {/* Hero section */}
      <section className="mx-auto max-w-5xl rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-10 lg:p-12">
        <div className="max-w-3xl space-y-5">
          <p className="text-xs font-semibold tracking-wide text-[var(--color-primary)]">
            {brandNameAr}
          </p>
          <h1 className="text-3xl font-bold leading-tight text-[var(--color-text)] sm:text-4xl lg:text-5xl">
            {headlineAr}
          </h1>
          <p className="text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
            {subtitleAr}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleStart}
              className="rounded-lg bg-[var(--color-primary)] px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90"
            >
              ابدأ الآن مجانًا
            </button>
            <button
              type="button"
              onClick={handlePricing}
              className="rounded-lg border border-[var(--color-border)] bg-transparent px-6 py-3 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-surface-alt)]"
            >
              استعراض الباقات والأسعار
            </button>
          </div>
        </div>
      </section>

      {/* Capabilities grid */}
      <section className="mx-auto max-w-5xl space-y-6">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-[var(--color-text)]">
            الركائز الأساسية للمنصة
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">
            مكونات قياسية مفحوصة وموحدة تمنح فريقك نقطة انطلاق صلبة منذ اليوم الأول.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {features.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-[var(--color-text)]">
                  {item.titleAr}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                  {item.descriptionAr}
                </p>
              </div>
              <p className="border-t border-[var(--color-border)] pt-3 text-xs font-semibold text-[var(--color-primary)]">
                {item.metricLabelAr}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Metrics band */}
      <section className="mx-auto grid max-w-5xl grid-cols-2 gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-6 lg:grid-cols-4">
        <div className="space-y-1">
          <p className="text-2xl font-bold tabular-nums text-[var(--color-text)]">99.9%</p>
          <p className="text-xs text-[var(--color-text-muted)]">جاهزية واستقرار تشغيلي</p>
        </div>
        <div className="space-y-1">
          <p className="text-2xl font-bold tabular-nums text-[var(--color-text)]">6</p>
          <p className="text-xs text-[var(--color-text-muted)]">طبقات برمجية مترابطة</p>
        </div>
        <div className="space-y-1">
          <p className="text-2xl font-bold tabular-nums text-[var(--color-text)]">5</p>
          <p className="text-xs text-[var(--color-text-muted)]">سمات بصرية متبدلة</p>
        </div>
        <div className="space-y-1">
          <p className="text-2xl font-bold tabular-nums text-[var(--color-text)]">100%</p>
          <p className="text-xs text-[var(--color-text-muted)]">دعم عربي واتجاه RTL</p>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-[var(--color-text)]">
            هل أنت مستعد لبدء مشروعك القادم؟
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">
            تواصل مع فريقنا أو أنشئ حسابك مباشرة لتفعيل كافة الوحدات القياسية.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate?.('/contact')}
          className="shrink-0 rounded-lg border border-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--color-primary)] transition hover:bg-[var(--color-primary)] hover:text-white"
        >
          تواصل معنا
        </button>
      </section>
    </div>
  );
};
