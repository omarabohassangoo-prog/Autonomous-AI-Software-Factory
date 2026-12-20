/**
 * Pricing Page (Arabic RTL) with monthly/annual billing toggle.
 */
import React, { useState } from 'react';

export interface PricingPlan {
  id: string;
  nameAr: string;
  descriptionAr: string;
  monthlyPrice: number;
  annualPrice: number;
  currencyAr: string;
  featuresAr: ReadonlyArray<string>;
  recommended?: boolean;
  ctaLabelAr: string;
}

export interface PricingPageProps {
  plans?: ReadonlyArray<PricingPlan>;
  onSelectPlan?: (planId: string, billing: 'monthly' | 'annual') => void;
}

const DEFAULT_PLANS: ReadonlyArray<PricingPlan> = [
  {
    id: 'starter',
    nameAr: 'البداية',
    descriptionAr: 'مناسبة للمشاريع الناشئة والنماذج الأولية.',
    monthlyPrice: 0,
    annualPrice: 0,
    currencyAr: 'ر.س',
    featuresAr: [
      'مستخدم واحد مع صلاحيات أساسية',
      'نواة الأمان وإدارة الجلسات',
      'قوالب البريد الإلكتروني الأساسية',
      'دعم فني عبر البريد',
    ],
    ctaLabelAr: 'ابدأ مجانًا',
  },
  {
    id: 'pro',
    nameAr: 'الاحترافية',
    descriptionAr: 'للشركات والفرق التي تطلق منتجات متكاملة.',
    monthlyPrice: 199,
    annualPrice: 159,
    currencyAr: 'ر.س',
    featuresAr: [
      'حتى 25 مستخدمًا ومصفوفة RBAC كاملة',
      'بوابات SMS وواتساب والبريد وPayPal',
      'محرر القوالب الديناميكي وبيئة الاختبار',
      'سجلات التدقيق والتنبيهات الفورية',
      'دعم فني ذو أولوية',
    ],
    recommended: true,
    ctaLabelAr: 'اختر الباقة الاحترافية',
  },
  {
    id: 'enterprise',
    nameAr: 'المؤسسات',
    descriptionAr: 'للمؤسسات الكبرى ذات المتطلبات الأمنية والتشغيلية الخاصة.',
    monthlyPrice: 599,
    annualPrice: 499,
    currencyAr: 'ر.س',
    featuresAr: [
      'مستخدمون وأدوار غير محدودة',
      'سياسات أمان وامتثال مخصصة',
      'لوحات تحكم ديناميكية لكل إدارة',
      'تكاملات برمجية خاصة ودعم مباشر',
    ],
    ctaLabelAr: 'تواصل للمبيعات',
  },
];

export const PricingPage: React.FC<PricingPageProps> = ({
  plans = DEFAULT_PLANS,
  onSelectPlan,
}) => {
  const [billing, setBilling] = useState<'monthly' | 'annual'>('annual');

  return (
    <div dir="rtl" className="mx-auto w-full max-w-6xl space-y-10 py-6 sm:py-10">
      <header className="space-y-4 text-center">
        <h1 className="text-3xl font-bold text-[var(--color-text)] sm:text-4xl">
          خطط وأسعار واضحة ومرنة
        </h1>
        <p className="mx-auto max-w-2xl text-sm text-[var(--color-text-muted)]">
          اختر الباقة المناسبة لحجم فريقك، مع إمكانية الترقية أو التغيير في أي وقت دون التزامات مخفية.
        </p>

        <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
          <button
            type="button"
            onClick={() => setBilling('monthly')}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold transition ${
              billing === 'monthly'
                ? 'bg-[var(--color-primary)] text-white'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            فوترة شهرية
          </button>
          <button
            type="button"
            onClick={() => setBilling('annual')}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold transition ${
              billing === 'annual'
                ? 'bg-[var(--color-primary)] text-white'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            فوترة سنوية (وفر 20%)
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {plans.map((plan) => {
          const price = billing === 'annual' ? plan.annualPrice : plan.monthlyPrice;
          return (
            <article
              key={plan.id}
              className={`flex flex-col justify-between rounded-2xl border p-6 ${
                plan.recommended
                  ? 'border-[var(--color-primary)] bg-[var(--color-surface)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)]'
              }`}
            >
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xl font-bold text-[var(--color-text)]">{plan.nameAr}</h2>
                    {plan.recommended && (
                      <span className="text-xs font-semibold text-[var(--color-primary)]">
                        الأكثر طلبًا
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--color-text-muted)]">{plan.descriptionAr}</p>
                </div>

                <div className="flex items-baseline gap-1.5 border-y border-[var(--color-border)] py-4">
                  <span className="text-3xl font-bold tabular-nums text-[var(--color-text)]">
                    {price === 0 ? 'مجانًا' : price}
                  </span>
                  {price > 0 && (
                    <span className="text-sm text-[var(--color-text-muted)]">
                      {plan.currencyAr} / شهريًا
                    </span>
                  )}
                </div>

                <ul className="space-y-2.5 text-sm text-[var(--color-text)]">
                  {plan.featuresAr.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-primary)]" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onSelectPlan?.(plan.id, billing)}
                className={`mt-6 w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                  plan.recommended
                    ? 'bg-[var(--color-primary)] text-white hover:opacity-90'
                    : 'border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]'
                }`}
              >
                {plan.ctaLabelAr}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
};
