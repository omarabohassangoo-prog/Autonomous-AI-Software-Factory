import { BadRequestError } from '../core/errors.js';
import { generateId, maskEmail } from '../core/helper.js';
import type { ServiceConfig, ServiceDeliveryResult } from './service.types.js';
import { escapeHtml } from './templates.service.js';

export interface EmailMessagePayload { readonly toEmail: string; readonly subject: string; readonly textBody: string; readonly htmlBody?: string; readonly idempotencyKey?: string; }
export interface EmailProviderAdapter { readonly providerName: string; send(payload: EmailMessagePayload, config: ServiceConfig): Promise<ServiceDeliveryResult>; }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function wrapRtlEmailHtml(subject: string, safeBody: string): string {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head><body style="padding:24px;background:#f8fafc;direction:rtl;font-family:Tahoma,Arial,sans-serif;"><div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;padding:24px;"><h1>${escapeHtml(subject)}</h1><div>${safeBody}</div></div></body></html>`;
}

export class SandboxDiagnosticEmailAdapter implements EmailProviderAdapter {
  public readonly providerName = 'sandbox-smtp';
  public async send(payload: EmailMessagePayload, config: ServiceConfig): Promise<ServiceDeliveryResult> {
    return { ok: true, serviceCode: 'EMAIL', provider: config.activeProvider || this.providerName, mode: config.mode, httpStatus: 200, externalId: generateId('eml_diag'), latencyMs: 18, sanitizedResponse: { adapter: 'DIAGNOSTIC_SANDBOX', recipientMasked: maskEmail(payload.toEmail), subjectChars: payload.subject.length } };
  }
}

export class EmailService {
  private readonly adapters = new Map<string, EmailProviderAdapter>();
  private readonly fallback: EmailProviderAdapter;
  constructor(options: { adapters?: ReadonlyArray<EmailProviderAdapter>; fallback?: EmailProviderAdapter } = {}) {
    this.fallback = options.fallback ?? new SandboxDiagnosticEmailAdapter();
    for (const a of options.adapters ?? []) this.adapters.set(a.providerName, a);
  }
  public async send(payload: EmailMessagePayload, config: ServiceConfig): Promise<ServiceDeliveryResult> {
    if (!config.isEnabled) throw new BadRequestError('Email disabled.', 'خدمة البريد الإلكتروني معطلة حالياً.');
    if (!EMAIL_RE.test(payload.toEmail.trim())) throw new BadRequestError('Invalid email.', 'صيغة البريد الإلكتروني غير صالحة.');
    if (!payload.subject.trim() || !payload.textBody.trim()) throw new BadRequestError('Missing subject/body.', 'عنوان البريد ونص الرسالة مطلوبان.');
    const adapter = config.mode === 'LIVE' ? this.adapters.get(config.activeProvider) ?? this.fallback : this.fallback;
    return adapter.send({ ...payload, htmlBody: payload.htmlBody ?? wrapRtlEmailHtml(payload.subject, escapeHtml(payload.textBody)) }, config);
  }
}
