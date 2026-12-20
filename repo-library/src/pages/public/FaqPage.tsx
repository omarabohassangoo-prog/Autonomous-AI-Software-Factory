/**
 * FAQ Page (Arabic RTL) with search filtering and accessible accordion controls.
 */
import React, { useMemo, useState } from 'react';

export interface FaqItem {
  id: string;
  categoryAr: string;
  questionAr: string;
  answerAr: string;
}

export interface FaqPageProps {
  items?: ReadonlyArray<FaqItem>;
}

const DEFAULT_FAQS: ReadonlyArray<FaqItem> = [
  {
    id: 'faq-1',
    categoryAr: 'الحساب والأمان',
    questionAr: 'كيف تحمي المنصة جلسات المستخدمين؟',
    answerAr: 'تعتمد المنصة على تدوير رموز الجلسة، والتحقق من بصمة المتصفح الآمنة للخصوصية، وحماية CSRF، وتحديد معدل الطلبات لمنع إساءة الاستخدام.',
  },
  {
    id: 'faq-2',
    categoryAr: 'الحساب والأمان',
    questionAr: 'هل يمكن تفعيل المصادقة الثنائية؟',
    answerAr: 'نعم، تتوفر صفحات التحقق عبر رمز OTP والمصادقة الثنائية (2FA) جاهزة للربط مع البريد أو الرسائل النصية أو تطبيقات المصادقة.',
  },
  {
    id: 'faq-3',
    categoryAr: 'الخدمات والتكامل',
    questionAr: 'ما هي بوابات الإشعارات والدفع المدعومة؟',
    answerAr: 'تشمل المكتبة موصلات مجردة لكل من الرسائل النصية (SMS)، والبريد الإلكتروني، وواتساب، وبوابة PayPal مع إمكانية إضافة أي مزود جديد بسهولة.',
  },
  {
    id: 'faq-4',
    categoryAr: 'الخصوصية والكوكيز',
    questionAr: 'كيف يتم التعامل مع موافقة ملفات تعريف الارتباط؟',
    answerAr: 'يظهر شريط الموافقة باللغة العربية ويسمح للمستخدم بالتحكم في الفئات غير الضرورية، ولا تُفعّل ملفات التحليل أو التسويق إلا بعد موافقته الصريحة.',
  },
  {
    id: 'faq-5',
    categoryAr: 'التخصيص',
    questionAr: 'هل تدعم الواجهة أكثر من سمة ولغة؟',
    answerAr: 'نعم، تدعم المنصة التبديل بين العربية (RTL) والإنجليزية (LTR)، بالإضافة إلى خمس سمات لونية تشمل الفاتح والداكن والتباين العالي.',
  },
];

export const FaqPage: React.FC<FaqPageProps> = ({ items = DEFAULT_FAQS }) => {
  const [query, setQuery] = useState<string>('');
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return items;
    return items.filter(
      (item) =>
        item.questionAr.toLowerCase().includes(trimmed) ||
        item.answerAr.toLowerCase().includes(trimmed) ||
        item.categoryAr.toLowerCase().includes(trimmed)
    );
  }, [items, query]);

  return (
    <div dir="rtl" className="mx-auto w-full max-w-4xl space-y-8 py-6 sm:py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">الأسئلة الشائعة</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          إجابات سريعة حول الأمان، الخدمات، الخصوصية، وطريقة التخصيص.
        </p>
      </header>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="ابحث في الأسئلة والإجابات..."
        className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]"
      />

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center text-sm text-[var(--color-text-muted)]">
          لم نجد أسئلة مطابقة لبحثك. جرّب كلمة مفتاحية أخرى.
        </p>
      ) : (
        <div className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          {filtered.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="flex w-full items-center justify-between gap-4 p-5 text-start transition hover:bg-[var(--color-surface-alt)]"
                >
                  <div className="space-y-1">
                    <span className="block text-xs text-[var(--color-primary)]">
                      {item.categoryAr}
                    </span>
                    <span className="block text-base font-bold text-[var(--color-text)]">
                      {item.questionAr}
                    </span>
                  </div>
                  <span className="shrink-0 text-lg font-bold text-[var(--color-text-muted)]">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-sm leading-relaxed text-[var(--color-text-muted)]">
                    {item.answerAr}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
