import { BadRequestError } from '../core/errors.js';
import { generateId, hmacSha256Hex, timingSafeEqualHex } from '../core/helper.js';
import type { ServiceConfig, ServiceDeliveryResult } from './service.types.js';

export interface PayPalCreateOrderInput { readonly amount: string; readonly currency: string; readonly descriptionAr: string; readonly referenceId: string; readonly idempotencyKey: string; readonly returnUrl: string; readonly cancelUrl: string; }
export interface PayPalOrderResult extends ServiceDeliveryResult { readonly orderId: string | null; readonly approvalUrl: string | null; readonly orderStatus: 'CREATED' | 'APPROVED' | 'COMPLETED' | 'FAILED'; }
export interface PayPalProviderAdapter {
  createOrder(input: PayPalCreateOrderInput, config: ServiceConfig): Promise<PayPalOrderResult>;
  captureOrder(orderId: string, idempotencyKey: string, config: ServiceConfig): Promise<PayPalOrderResult>;
}

export function verifyPayPalWebhookHmac(rawBody: string, sigHex: string | undefined, secret: string): boolean {
  if (!sigHex || !secret) return false;
  return timingSafeEqualHex(sigHex.trim().toLowerCase(), hmacSha256Hex(rawBody, secret).toLowerCase());
}

export class SandboxDiagnosticPayPalAdapter implements PayPalProviderAdapter {
  public async createOrder(input: PayPalCreateOrderInput, config: ServiceConfig): Promise<PayPalOrderResult> {
    const orderId = `SBX-${generateId('pp').slice(3, 15).toUpperCase()}`;
    return { ok: true, serviceCode: 'PAYPAL', provider: config.activeProvider || 'paypal_rest_v2', mode: config.mode, httpStatus: 201, externalId: orderId, orderId, orderStatus: 'CREATED', approvalUrl: `${input.returnUrl}?sandbox_order_id=${encodeURIComponent(orderId)}`, latencyMs: 24, sanitizedResponse: { adapter: 'DIAGNOSTIC_SANDBOX', orderId, amount: input.amount, currency: input.currency } };
  }
  public async captureOrder(orderId: string, _key: string, config: ServiceConfig): Promise<PayPalOrderResult> {
    return { ok: true, serviceCode: 'PAYPAL', provider: config.activeProvider || 'paypal_rest_v2', mode: config.mode, httpStatus: 200, externalId: orderId, orderId, orderStatus: 'COMPLETED', approvalUrl: null, latencyMs: 20, sanitizedResponse: { adapter: 'DIAGNOSTIC_SANDBOX', orderId, captured: true } };
  }
}

export class PayPalService {
  private readonly liveAdapter: PayPalProviderAdapter | null;
  private readonly fallback: PayPalProviderAdapter;
  constructor(options: { liveAdapter?: PayPalProviderAdapter | null; fallback?: PayPalProviderAdapter } = {}) {
    this.liveAdapter = options.liveAdapter ?? null;
    this.fallback = options.fallback ?? new SandboxDiagnosticPayPalAdapter();
  }
  public async createOrder(input: PayPalCreateOrderInput, config: ServiceConfig): Promise<PayPalOrderResult> {
    if (!config.isEnabled) throw new BadRequestError('PayPal disabled.', 'خدمة PayPal معطلة حالياً.');
    if (!/^\d+(\.\d{1,2})?$/.test(input.amount) || Number.parseFloat(input.amount) <= 0) throw new BadRequestError('Invalid amount.', 'قيمة المبلغ غير صالحة.');
    if (!/^[A-Z]{3}$/.test(input.currency.toUpperCase())) throw new BadRequestError('Invalid currency.', 'رمز العملة غير صحيح.');
    const adapter = config.mode === 'LIVE' && this.liveAdapter ? this.liveAdapter : this.fallback;
    return adapter.createOrder({ ...input, currency: input.currency.toUpperCase() }, config);
  }
  public async captureOrder(orderId: string, idempotencyKey: string, config: ServiceConfig): Promise<PayPalOrderResult> {
    if (!config.isEnabled) throw new BadRequestError('PayPal disabled.', 'خدمة PayPal معطلة حالياً.');
    const adapter = config.mode === 'LIVE' && this.liveAdapter ? this.liveAdapter : this.fallback;
    return adapter.captureOrder(orderId.trim(), idempotencyKey, config);
  }
}
