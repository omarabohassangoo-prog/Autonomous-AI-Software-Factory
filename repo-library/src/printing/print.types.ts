import type {
  EntityId,
  IsoDateString,
  Nullable,
} from '../types/common.types.js';

export type PaperSize = 'A4' | 'A5' | 'THERMAL_80' | 'THERMAL_58';
export type PrintOrientation = 'portrait' | 'landscape';
export type BarcodeSlotType = 'QR' | 'CODE128' | 'NONE';

export interface PrintTemplateRecord {
  readonly id: EntityId;
  readonly templateKey: string;
  readonly titleAr: string;
  readonly paperSize: PaperSize;
  readonly orientation: PrintOrientation;
  readonly headerAr: string;
  readonly bodyTemplateAr: string;
  readonly footerAr: string;
  readonly barcodeType: BarcodeSlotType;
  readonly barcodeValueTemplate: Nullable<string>;
  readonly allowedPlaceholders: ReadonlyArray<string>;
  readonly version: number;
  readonly updatedAt: IsoDateString;
}

export interface RenderedPrintDocument {
  readonly jobId: EntityId;
  readonly templateKey: string;
  readonly templateVersion: number;
  readonly titleAr: string;
  readonly paperSize: PaperSize;
  readonly orientation: PrintOrientation;
  readonly headerTextAr: string;
  readonly bodyTextAr: string;
  readonly footerTextAr: string;
  readonly barcodeType: BarcodeSlotType;
  readonly barcodeValue: Nullable<string>;
  readonly lineItems: ReadonlyArray<{ readonly labelAr: string; readonly valueAr: string }>;
  readonly renderedAt: IsoDateString;
}
