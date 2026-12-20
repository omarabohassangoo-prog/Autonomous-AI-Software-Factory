/**
 * Print Preview Modal (Arabic RTL).
 * Isolates printable area with @media print CSS rules and supports A4/A5/Thermal switching,
 * QR/barcode slots, direct browser print, and PDF save trigger.
 */
import React, { useState } from 'react';
import type { PaperSize, RenderedPrintDocument } from './print.types.js';
import { PAPER_DIMENSION_MM } from './print-templates.service.js';

export interface PrintPreviewModalProps {
  readonly open: boolean;
  readonly document: RenderedPrintDocument | null;
  readonly onClose: () => void;
  readonly onExportPdf?: (doc: RenderedPrintDocument) => Promise<void> | void;
}

const PAPER_WIDTH_CLASS: Record<PaperSize, string> = {
  A4: 'max-w-[794px]',
  A5: 'max-w-[559px]',
  THERMAL_80: 'max-w-[302px]',
  THERMAL_58: 'max-w-[220px]',
};

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  open,
  document: doc,
  onClose,
  onExportPdf,
}) => {
  const [overrideSize, setOverrideSize] = useState<PaperSize | null>(null);
  const [exporting, setExporting] = useState(false);

  if (!open || !doc) return null;

  const activeSize: PaperSize = overrideSize ?? doc.paperSize;
  const dims = PAPER_DIMENSION_MM[activeSize];

  const handlePrint = (): void => {
    window.print();
  };

  const handlePdf = async (): Promise<void> => {
    if (!onExportPdf) {
      window.print();
      return;
    }
    setExporting(true);
    try {
      await onExportPdf({ ...doc, paperSize: activeSize });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="معاينة الطباعة"
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/75 p-4 print:static print:bg-white print:p-0"
    >
      {/* Print-only isolation rules */}
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .printable-sheet, .printable-sheet * { visibility: visible; }
          .printable-sheet {
            position: fixed;
            inset: 0;
            margin: 0 auto;
            box-shadow: none !important;
            border: none !important;
          }
          @page { size: ${activeSize.startsWith('THERMAL') ? `${dims.widthMm}mm auto` : `${activeSize} ${doc.orientation}`}; margin: 10mm; }
        }
      `}</style>

      {/* Non-printing toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-white print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-sm font-bold">{doc.titleAr}</h2>
          <select
            aria-label="مقاس الورق"
            value={activeSize}
            onChange={(e) => setOverrideSize(e.target.value as PaperSize)}
            className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-white"
          >
            {(Object.keys(PAPER_DIMENSION_MM) as PaperSize[]).map((size) => (
              <option key={size} value={size}>
                {PAPER_DIMENSION_MM[size].labelAr}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            طباعة مباشرة
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handlePdf}
            className="rounded-lg border border-slate-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {exporting ? 'جارٍ التجهيز...' : 'حفظ PDF'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            إغلاق
          </button>
        </div>
      </div>

      {/* Preview canvas */}
      <div className="flex-1 overflow-y-auto print:overflow-visible">
        <article
          dir="rtl"
          className={`printable-sheet mx-auto w-full ${PAPER_WIDTH_CLASS[activeSize]} space-y-5 rounded-lg border border-slate-300 bg-white p-6 text-slate-900 shadow-2xl sm:p-8`}
        >
          <header className="border-b border-slate-300 pb-4 text-center">
            <p className="whitespace-pre-line text-base font-bold text-slate-900">
              {doc.headerTextAr}
            </p>
            <p className="mt-1 font-mono text-[10px] text-slate-500">
              مرجع الطباعة: {doc.jobId} · الإصدار v{doc.templateVersion}
            </p>
          </header>

          <section className="whitespace-pre-line text-sm leading-8 text-slate-800">
            {doc.bodyTextAr}
          </section>

          {doc.lineItems.length > 0 && (
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <tbody>
                {doc.lineItems.map((item) => (
                  <tr key={item.labelAr} className="border-b border-slate-200">
                    <th className="bg-slate-50 px-3 py-2 text-start font-semibold text-slate-700">
                      {item.labelAr}
                    </th>
                    <td className="px-3 py-2 text-end tabular-nums text-slate-900">
                      {item.valueAr}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {doc.barcodeType !== 'NONE' && doc.barcodeValue && (
            <div className="flex flex-col items-center gap-1 rounded-md border border-dashed border-slate-400 p-3 text-center">
              <span className="text-[10px] font-semibold text-slate-600">
                {doc.barcodeType === 'QR' ? 'موضع رمز الاستجابة السريعة (QR)' : 'موضع الباركود (CODE128)'}
              </span>
              <span dir="ltr" className="font-mono text-[11px] font-bold text-slate-900">
                {doc.barcodeValue}
              </span>
            </div>
          )}

          <footer className="border-t border-slate-300 pt-3 text-center text-xs text-slate-600">
            <p className="whitespace-pre-line">{doc.footerTextAr}</p>
            <p className="mt-1 text-[10px] tabular-nums text-slate-400">
              تاريخ التوليد: {doc.renderedAt.slice(0, 19).replace('T', ' ')}
            </p>
          </footer>
        </article>
      </div>
    </div>
  );
};
