import { NotFoundError } from '../core/errors.js';
import { generateId, nowIso } from '../core/helper.js';
import type {
  PaperSize,
  PrintTemplateRecord,
  RenderedPrintDocument,
} from './print.types.js';

const PLACEHOLDER_REGEX = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

function extractPlaceholders(input: string): ReadonlyArray<string> {
  const found = new Set<string>();
  for (const match of input.matchAll(PLACEHOLDER_REGEX)) {
    if (match[1]) found.add(match[1]);
  }
  return Array.from(found);
}

function interpolateText(template: string, variables: Readonly<Record<string, string>>): string {
  return template.replace(PLACEHOLDER_REGEX, (_, key: string) => {
    const raw = variables[key];
    return raw !== undefined ? String(raw) : `{{${key}}}`;
  });
}

export const DEFAULT_PRINT_TEMPLATES: ReadonlyArray<Omit<PrintTemplateRecord, 'id' | 'updatedAt'>> = [
  {
    templateKey: 'invoice_a4',
    titleAr: 'فاتورة ضريبية قياسية (A4)',
    paperSize: 'A4',
    orientation: 'portrait',
    headerAr: '{{company_name}} — الرقم الضريبي: {{tax_number}}',
    bodyTemplateAr: 'فاتورة رقم: {{invoice_number}}\nالعميل: {{customer_name}}\nتاريخ الإصدار: {{issue_date}}\nالإجمالي شامل الضريبة: {{total_amount}} {{currency}}',
    footerAr: 'شكرًا لتعاملكم معنا. هذه الوثيقة صادرة إلكترونيًا وموثقة برمز التحقق.',
    barcodeType: 'QR',
    barcodeValueTemplate: '{{invoice_number}}|{{total_amount}}|{{issue_date}}',
    allowedPlaceholders: ['company_name', 'tax_number', 'invoice_number', 'customer_name', 'issue_date', 'total_amount', 'currency'],
    version: 1,
  },
  {
    templateKey: 'receipt_a5',
    titleAr: 'سند قبض رسمي (A5)',
    paperSize: 'A5',
    orientation: 'landscape',
    headerAr: '{{company_name}} — سند قبض مالي',
    bodyTemplateAr: 'رقم السند: {{receipt_number}}\nاستلمنا من السيد/السيدة: {{payer_name}}\nمبلغ وقدره: {{amount}} {{currency}}\nوذلك مقابل: {{reason}}',
    footerAr: 'توقيع المحاسب: {{accountant_name}} · التاريخ: {{issue_date}}',
    barcodeType: 'CODE128',
    barcodeValueTemplate: '{{receipt_number}}',
    allowedPlaceholders: ['company_name', 'receipt_number', 'payer_name', 'amount', 'currency', 'reason', 'accountant_name', 'issue_date'],
    version: 1,
  },
  {
    templateKey: 'thermal_receipt_80',
    titleAr: 'إيصال حراري (80mm)',
    paperSize: 'THERMAL_80',
    orientation: 'portrait',
    headerAr: '{{store_name}}\n{{branch_name}}',
    bodyTemplateAr: 'طلب #{{order_number}}\nالتاريخ: {{order_date}}\nالصافي: {{total_amount}} {{currency}}\nطريقة الدفع: {{payment_method}}',
    footerAr: 'نسعد بخدمتكم دائمًا',
    barcodeType: 'QR',
    barcodeValueTemplate: '{{order_number}}',
    allowedPlaceholders: ['store_name', 'branch_name', 'order_number', 'order_date', 'total_amount', 'currency', 'payment_method'],
    version: 1,
  },
];

export const PAPER_DIMENSION_MM: Readonly<Record<PaperSize, { readonly widthMm: number; readonly minHeightMm: number; readonly labelAr: string }>> = {
  A4: { widthMm: 210, minHeightMm: 297, labelAr: 'A4 (210×297 مم)' },
  A5: { widthMm: 148, minHeightMm: 210, labelAr: 'A5 (148×210 مم)' },
  THERMAL_80: { widthMm: 80, minHeightMm: 120, labelAr: 'حراري 80 مم' },
  THERMAL_58: { widthMm: 58, minHeightMm: 100, labelAr: 'حراري 58 مم' },
};

export class PrintTemplatesService {
  private readonly templates = new Map<string, PrintTemplateRecord>();

  constructor(seedDefaults = true) {
    if (seedDefaults) {
      const now = nowIso();
      for (const tpl of DEFAULT_PRINT_TEMPLATES) {
        this.templates.set(tpl.templateKey, {
          ...tpl,
          id: generateId('ptpl'),
          updatedAt: now,
        });
      }
    }
  }

  public listTemplates(): ReadonlyArray<PrintTemplateRecord> {
    return Array.from(this.templates.values());
  }

  public upsertTemplate(
    input: Omit<PrintTemplateRecord, 'id' | 'allowedPlaceholders' | 'version' | 'updatedAt'>,
  ): PrintTemplateRecord {
    const existing = this.templates.get(input.templateKey);
    const allText = `${input.headerAr}\n${input.bodyTemplateAr}\n${input.footerAr}\n${input.barcodeValueTemplate ?? ''}`;
    const record: PrintTemplateRecord = {
      ...input,
      id: existing?.id ?? generateId('ptpl'),
      allowedPlaceholders: extractPlaceholders(allText),
      version: existing ? existing.version + 1 : 1,
      updatedAt: nowIso(),
    };
    this.templates.set(record.templateKey, record);
    return record;
  }

  public renderDocument(
    templateKey: string,
    variables: Readonly<Record<string, string>>,
    lineItems: ReadonlyArray<{ readonly labelAr: string; readonly valueAr: string }> = [],
  ): RenderedPrintDocument {
    const tpl = this.templates.get(templateKey);
    if (!tpl) {
      throw new NotFoundError(`Print template "${templateKey}"`, 'قالب الطباعة');
    }

    return {
      jobId: generateId('pjob'),
      templateKey: tpl.templateKey,
      templateVersion: tpl.version,
      titleAr: tpl.titleAr,
      paperSize: tpl.paperSize,
      orientation: tpl.orientation,
      headerTextAr: interpolateText(tpl.headerAr, variables),
      bodyTextAr: interpolateText(tpl.bodyTemplateAr, variables),
      footerTextAr: interpolateText(tpl.footerAr, variables),
      barcodeType: tpl.barcodeType,
      barcodeValue: tpl.barcodeValueTemplate
        ? interpolateText(tpl.barcodeValueTemplate, variables)
        : null,
      lineItems,
      renderedAt: nowIso(),
    };
  }
}
