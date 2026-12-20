import { BadRequestError } from '../core/errors.js';
import { generateId, maskPhone } from '../core/helper.js';
import type { ServiceConfig, ServiceDeliveryResult } from './service.types.js';

export interface SmsMessagePayload { readonly toPhone: string; readonly body: string; readonly senderId?: string; readonly idempotencyKey?: string; }
export interface SmsProviderAdapter { readonly providerName: string; send(payload: SmsMessagePayload, config: ServiceConfig): Promise<ServiceDeliveryResult>; }
const E164 = /^\+?[1-9]\d{7,14}$/;

export class SandboxDiagnosticSmsAdapter implements SmsProviderAdapter {
  public readonly providerName = 'sandbox-sms';
  public async send(payload: SmsMessagePayload, config: ServiceConfig): Promise<ServiceDeliveryResult> {
    return { ok: true, serviceCode: 'SMS', provider: config.activeProvider || this.providerName, mode: config.mode, httpStatus: 200, externalId: generateId('sms_diag'), latencyMs: 12, sanitizedResponse: { adapter: 'DIAGNOSTIC_SANDBOX', recipientMasked: maskPhone(payload.toPhone), lengthChars: payload.body.length } };
  }
}

export class SmsService {
  private readonly adapters = new Map<string, SmsProviderAdapter>();
  private readonly fallback: SmsProviderAdapter;
  constructor(options: { adapters?: ReadonlyArray<SmsProviderAdapter>; fallback?: SmsProviderAdapter } = {}) {
    this.fallback = options.fallback ?? new SandboxDiagnosticSmsAdapter();
    for (const a of options.adapters ?? []) this.adapters.set(a.providerName, a);
  }
  public async send(payload: SmsMessagePayload, config: ServiceConfig): Promise<ServiceDeliveryResult> {
    if (!config.isEnabled) throw new BadRequestError('SMS disabled.', 'خدمة SMS معطلة حالياً.');
    const phone = payload.toPhone.replace(/[\s()-]+/g, '');
    if (!E164.test(phone)) throw new BadRequestError('Invalid phone.', 'صيغة رقم الهاتف غير صحيحة.');
    if (!payload.body.trim()) throw new BadRequestError('Empty body.', 'نص الرسالة فارغ.');
    const adapter = config.mode === 'LIVE' ? this.adapters.get(config.activeProvider) ?? this.fallback : this.fallback;
    return adapter.send({ ...payload, toPhone: phone }, config);
  }
}
