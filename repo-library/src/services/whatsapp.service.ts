import { BadRequestError } from '../core/errors.js';
import { generateId, hmacSha256Hex, maskPhone, timingSafeEqualHex } from '../core/helper.js';
import type { ServiceConfig, ServiceDeliveryResult } from './service.types.js';

export interface WhatsAppMessagePayload { readonly toPhone: string; readonly textBody: string; readonly templateName?: string; readonly templateParams?: ReadonlyArray<string>; }
export interface WhatsAppProviderAdapter { readonly providerName: string; send(payload: WhatsAppMessagePayload, config: ServiceConfig): Promise<ServiceDeliveryResult>; }

export function verifyWhatsAppWebhookSignature(rawBody: string, header: string | undefined, appSecret: string): boolean {
  if (!header || !appSecret) return false;
  return timingSafeEqualHex(header.replace(/^sha256=/i, '').trim().toLowerCase(), hmacSha256Hex(rawBody, appSecret).toLowerCase());
}

export class SandboxDiagnosticWhatsAppAdapter implements WhatsAppProviderAdapter {
  public readonly providerName = 'sandbox-whatsapp';
  public async send(payload: WhatsAppMessagePayload, config: ServiceConfig): Promise<ServiceDeliveryResult> {
    return { ok: true, serviceCode: 'WHATSAPP', provider: config.activeProvider || this.providerName, mode: config.mode, httpStatus: 200, externalId: generateId('wa_diag'), latencyMs: 15, sanitizedResponse: { adapter: 'DIAGNOSTIC_SANDBOX', recipientMasked: maskPhone(payload.toPhone), templateName: payload.templateName ?? 'freeform_text' } };
  }
}

export class WhatsAppService {
  private readonly adapters = new Map<string, WhatsAppProviderAdapter>();
  private readonly fallback: WhatsAppProviderAdapter;
  constructor(options: { adapters?: ReadonlyArray<WhatsAppProviderAdapter>; fallback?: WhatsAppProviderAdapter } = {}) {
    this.fallback = options.fallback ?? new SandboxDiagnosticWhatsAppAdapter();
    for (const a of options.adapters ?? []) this.adapters.set(a.providerName, a);
  }
  public async send(payload: WhatsAppMessagePayload, config: ServiceConfig): Promise<ServiceDeliveryResult> {
    if (!config.isEnabled) throw new BadRequestError('WhatsApp disabled.', 'خدمة واتساب معطلة حالياً.');
    const cleanPhone = payload.toPhone.replace(/[\s()-]+/g, '');
    if (!/^\+?[1-9]\d{7,14}$/.test(cleanPhone)) throw new BadRequestError('Invalid phone.', 'رقم المستلم غير صالح.');
    const adapter = config.mode === 'LIVE' ? this.adapters.get(config.activeProvider) ?? this.fallback : this.fallback;
    return adapter.send({ ...payload, toPhone: cleanPhone }, config);
  }
}
