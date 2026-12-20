/**
 * About Page (Arabic RTL). Presents mission, engineering principles, and team milestones.
 */
import React from 'react';

export interface AboutPrinciple {
  id: string;
  titleAr: string;
  descriptionAr: string;
}

export interface AboutMilestone {
  year: string;
  titleAr: string;
  summaryAr: string;
}

export interface AboutPageProps {
  brandNameAr: string;
  missionAr?: string;
  visionAr?: string;
  principles?: ReadonlyArray<AboutPrinciple>;
  milestones?: ReadonlyArray<AboutMilestone>;
}

const DEFAULT_PRINCIPLES: ReadonlyArray<AboutPrinciple> = [
  {
    id: 'clarity',
    titleAr: 'الوضوح والبساطة الهندسية',
    descriptionAr: 'نفضل البنية الواضحة والعقود الصارمة القابلة للصيانة على التعقيد غير المبرر.',
  },
  {
    id: 'privacy',
    titleAr: 'الخصوصية والأمان افتراضيًا',
    descriptionAr: 'يُبنى كل مسار بفرض التحقق من الهوية والصلاحيات وسجلات التدقيق منذ اللحظة الأولى.',
  },
  {
    id: 'accessibility',
    titleAr: 'تجربة عادلة على كل شاشة',
    descriptionAr: 'نصمم الواجهات العربية لتعمل بسلاسة على الهواتف الصغيرة والأجهزة اللوحية وسطح المكتب.',
  },
];

const DEFAULT_MILESTONES: ReadonlyArray<AboutMilestone> = [
  {
    year: '2024',
    titleAr: 'إطلاق النواة البرمجية الموحدة',
    summaryAr: 'اعتماد عقود البيانات الموحدة وطبقات الأمان والخدمات القياسية.',
  },
  {
    year: '2025',
    titleAr: 'توسيع محرك السمات واللغات',
    summaryAr: 'دعم التبديل الديناميكي بين العربية والإنجليزية وخمس سمات بصرية.',
  },
  {
    year: '2026',
    titleAr: 'منظومة اللوحات القابلة للتوسع',
    summaryAr: 'إتاحة قوالب لوحات تحكم جاهزة تتكيف تلقائيًا مع أي دور وظيفي ومصفوفة صلاحيات.',
  },
];

export const AboutPage: React.FC<AboutPageProps> = ({
  brandNameAr,
  missionAr = 'تمكين الفرق والشركات من بناء منتجات رقمية متماسكة وآمنة دون إعادة اختراع الأساسيات في كل مشروع.',
  visionAr = 'أن تكون كل منصة عربية مبنية على معايير عالمية في الأداء، الخصوصية، وسهولة التوسع.',
  principles = DEFAULT_PRINCIPLES,
  milestones = DEFAULT_MILESTONES,
}) => {
  return (
    <div dir="rtl" className="mx-auto w-full max-w-5xl space-y-12 py-6 sm:py-10">
      <header className="space-y-3 border-b border-[var(--color-border)] pb-8">
        <p className="text-xs font-semibold text-[var(--color-primary)]">عن {brandNameAr}</p>
        <h1 className="text-3xl font-bold text-[var(--color-text)] sm:text-4xl">
          نصنع أساسًا برمجيًا يُعتمد عليه
        </h1>
        <p className="max-w-3xl text-base leading-relaxed text-[var(--color-text-muted)]">
          {missionAr}
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <h2 className="mb-2 text-lg font-bold text-[var(--color-text)]">رسالتنا</h2>
          <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{missionAr}</p>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <h2 className="mb-2 text-lg font-bold text-[var(--color-text)]">رؤيتنا</h2>
          <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{visionAr}</p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-[var(--color-text)]">مبادئ العمل</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {principles.map((item) => (
            <article
              key={item.id}
              className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <h3 className="text-base font-bold text-[var(--color-text)]">{item.titleAr}</h3>
              <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                {item.descriptionAr}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-[var(--color-text)]">محطات التطوير</h2>
        <ol className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          {milestones.map((milestone) => (
            <li key={milestone.year} className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:gap-6">
              <span className="shrink-0 text-lg font-bold tabular-nums text-[var(--color-primary)]">
                {milestone.year}
              </span>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[var(--color-text)]">
                  {milestone.titleAr}
                </h3>
                <p className="text-sm text-[var(--color-text-muted)]">{milestone.summaryAr}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
};
