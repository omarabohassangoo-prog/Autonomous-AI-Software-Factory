/**
 * Legal Pages (Arabic RTL): Terms of Service, Privacy Policy, and Cookie Policy.
 */
import React from 'react';

interface LegalSection {
  titleAr: string;
  bodyAr: string;
}

interface LegalDocumentProps {
  brandNameAr: string;
  lastUpdatedAr?: string;
}

const LegalDocumentLayout: React.FC<{
  titleAr: string;
  subtitleAr: string;
  lastUpdatedAr: string;
  sections: ReadonlyArray<LegalSection>;
}> = ({ titleAr, subtitleAr, lastUpdatedAr, sections }) => (
  <article dir="rtl" className="mx-auto w-full max-w-4xl space-y-8 py-6 sm:py-10">
    <header className="space-y-2 border-b border-[var(--color-border)] pb-6">
      <h1 className="text-3xl font-bold text-[var(--color-text)]">{titleAr}</h1>
      <p className="text-sm text-[var(--color-text-muted)]">{subtitleAr}</p>
      <p className="text-xs text-[var(--color-text-muted)]">آخر تحديث: {lastUpdatedAr}</p>
    </header>

    <div className="space-y-6">
      {sections.map((section) => (
        <section
          key={section.titleAr}
          className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
        >
          <h2 className="text-lg font-bold text-[var(--color-text)]">{section.titleAr}</h2>
          <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{section.bodyAr}</p>
        </section>
      ))}
    </div>
  </article>
);

export const TermsOfServicePage: React.FC<LegalDocumentProps> = ({
  brandNameAr,
  lastUpdatedAr = 'يناير 2026',
}) => {
  const sections: LegalSection[] = [
    {
      titleAr: '1. قبول الشروط',
      bodyAr: `باستخدامك لمنصة ${brandNameAr} فإنك توافق على الالتزام بهذه الشروط والأحكام وبكافة الأنظمة واللوائح المعمول بها.`,
    },
    {
      titleAr: '2. أمان الحساب والمسؤولية',
      bodyAr: 'يلتزم المستخدم بالحفاظ على سرية بيانات الدخول وعدم مشاركتها مع الغير، وإبلاغ إدارة المنصة فور الاشتباه بأي وصول غير مصرح به.',
    },
    {
      titleAr: '3. الاستخدام المقبول',
      bodyAr: 'يُحظر استخدام المنصة في أي نشاط يضر بالبنية التحتية أو ينتهك حقوق الملكية الفكرية أو يخالف خصوصية المستخدمين الآخرين.',
    },
    {
      titleAr: '4. تعديل الخدمة والشروط',
      bodyAr: 'تحتفظ المنصة بحق تطوير الميزات أو تحديث هذه الشروط عند الحاجة، مع إشعار المستخدمين بأي تغييرات جوهرية عبر القنوات المعتمدة.',
    },
  ];

  return (
    <LegalDocumentLayout
      titleAr="شروط الاستخدام"
      subtitleAr={`الضوابط التنظيمية لاستخدام خدمات وحسابات ${brandNameAr}.`}
      lastUpdatedAr={lastUpdatedAr}
      sections={sections}
    />
  );
};

export const PrivacyPolicyPage: React.FC<LegalDocumentProps> = ({
  brandNameAr,
  lastUpdatedAr = 'يناير 2026',
}) => {
  const sections: LegalSection[] = [
    {
      titleAr: '1. البيانات التي نجمعها',
      bodyAr: `تجمع ${brandNameAr} الحد الأدنى من البيانات اللازمة لتشغيل الحساب وتقديم الخدمات، مثل الاسم والبريد الإلكتروني وسجلات الأمان الأساسية.`,
    },
    {
      titleAr: '2. الغرض من المعالجة',
      bodyAr: 'تُستخدم البيانات لإدارة الهوية والصلاحيات، إرسال الإشعارات الضرورية، تحسين الأداء، والامتثال لمتطلبات التدقيق والأمان.',
    },
    {
      titleAr: '3. حماية البيانات والاحتفاظ بها',
      bodyAr: 'نطبق تشفير النقل والتخزين وسياسات صلاحيات دقيقة، ولا نحتفظ بالبيانات إلا للمدة اللازمة لتحقيق الغرض التشغيلي أو النظامي.',
    },
    {
      titleAr: '4. حقوق المستخدم',
      bodyAr: 'يحق لك طلب الاطلاع على بياناتك أو تصحيحها أو تحديث تفضيلات الخصوصية وإغلاق حسابك عبر صفحة الملف الشخصي أو التواصل مع الدعم.',
    },
  ];

  return (
    <LegalDocumentLayout
      titleAr="سياسة الخصوصية"
      subtitleAr="توضيح شفاف حول كيفية جمع البيانات وحمايتها واحترام حقوقك."
      lastUpdatedAr={lastUpdatedAr}
      sections={sections}
    />
  );
};

export const CookiePolicyPage: React.FC<LegalDocumentProps> = ({
  brandNameAr,
  lastUpdatedAr = 'يناير 2026',
}) => {
  const sections: LegalSection[] = [
    {
      titleAr: '1. ملفات تعريف الارتباط الضرورية',
      bodyAr: `تُستخدم هذه الملفات لضمان عمل ${brandNameAr} بأمان، مثل إدارة الجلسة وحماية CSRF وحفظ لغة وسمة الواجهة، ولا يمكن تعطيلها.`,
    },
    {
      titleAr: '2. ملفات التحليلات والأداء',
      bodyAr: 'تساعدنا على فهم أنماط الاستخدام وتحسين سرعة الصفحات. لا يتم تفعيلها إلا بعد موافقتك الصريحة عبر شريط الموافقة.',
    },
    {
      titleAr: '3. ملفات التسويق والتخصيص',
      bodyAr: 'تُستخدم فقط لتخصيص العروض والرسائل الترويجية عند موافقتك، ويمكنك سحب الموافقة في أي وقت دون التأثير على وظائف حسابك الأساسية.',
    },
    {
      titleAr: '4. إدارة التفضيلات',
      bodyAr: 'يمكنك مراجعة وتغيير اختياراتك في أي وقت من خلال نافذة إعدادات ملفات تعريف الارتباط أو إعدادات المتصفح الخاص بك.',
    },
  ];

  return (
    <LegalDocumentLayout
      titleAr="سياسة ملفات تعريف الارتباط"
      subtitleAr="أنواع الملفات المستخدمة وآلية التحكم الكامل في موافقتك."
      lastUpdatedAr={lastUpdatedAr}
      sections={sections}
    />
  );
};
