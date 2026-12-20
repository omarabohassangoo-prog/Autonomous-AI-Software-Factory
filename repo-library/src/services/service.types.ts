import type { EntityId, IsoDateString, JsonObject, Nullable } from '../types/common.types.js';

export type ServiceCode = 'SMS' | 'EMAIL' | 'WHATSAPP' | 'PAYPAL';
export type ServiceMode = 'SANDBOX' | 'LIVE';
export type MessageServiceCode = Exclude<ServiceCode, 'PAYPAL'>;

export interface ServiceConfig {
  readonly serviceCode: ServiceCode;
  readonly displayNameAr: string;
  readonly descriptionAr: string;
  readonly isEnabled: boolean;
  readonly mode: ServiceMode;
  readonly activeProvider: string;
  readonly supportedProviders: ReadonlyArray<string>;
  readonly publicConfig: Readonly<Record<string, string>>;
  readonly hasSecretConfigured: boolean;
  readonly lastTestedAt: Nullable<IsoDateString>;
  readonly lastTestStatus: 'SUCCESS' | 'FAILED' | 'UNTESTED';
}

export interface ServiceDeliveryResult {
  readonly ok: boolean;
  readonly serviceCode: ServiceCode;
  readonly provider: string;
  readonly mode: ServiceMode;
  readonly httpStatus: number;
  readonly externalId: Nullable<string>;
  readonly latencyMs: number;
  readonly sanitizedResponse: JsonObject;
  readonly errorMessageAr?: string;
}

export interface ServiceLogRecord {
  readonly id: EntityId;
  readonly serviceCode: ServiceCode;
  readonly provider: string;
  readonly direction: 'TEST' | 'OUTBOUND' | 'WEBHOOK';
  readonly recipientMasked: string;
  readonly status: 'SUCCESS' | 'FAILED';
  readonly httpStatus: number;
  readonly latencyMs: number;
  readonly previewAr: string;
  readonly sanitizedResponse: JsonObject;
  readonly createdAt: IsoDateString;
}

export interface ServiceTemplate {
  readonly id: EntityId;
  readonly serviceCode: MessageServiceCode;
  readonly templateKey: string;
  readonly titleAr: string;
  readonly subjectAr: string;
  readonly bodyAr: string;
  readonly allowedPlaceholders: ReadonlyArray<string>;
  readonly version: number;
  readonly updatedAt: IsoDateString;
}

export interface TemplateUpsertInput {
  readonly id?: EntityId;
  readonly serviceCode: MessageServiceCode;
  readonly templateKey: string;
  readonly titleAr: string;
  readonly subjectAr?: string;
  readonly bodyAr: string;
}

export interface ServiceTestRequest {
  readonly serviceCode: ServiceCode;
  readonly recipient: string;
  readonly templateId?: EntityId;
  readonly sampleVars?: Readonly<Record<string, string>>;
  readonly amount?: string;
  readonly currency?: string;
}
