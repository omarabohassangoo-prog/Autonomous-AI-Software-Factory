import type { EntityId } from '../types/common.types.js';
import { NotFoundError, ValidationError } from '../core/errors.js';
import { generateId, nowIso } from '../core/helper.js';
import type { MessageServiceCode, ServiceTemplate, TemplateUpsertInput } from './service.types.js';

const PLACEHOLDER_REGEX = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

export function extractPlaceholders(content: string): string[] {
  const keys = new Set<string>();
  for (const m of content.matchAll(PLACEHOLDER_REGEX)) if (m[1]) keys.add(m[1]);
  return Array.from(keys);
}

export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function renderTemplateString(template: string, variables: Readonly<Record<string, string>>, options: { escapeValuesAsHtml?: boolean } = {}): { rendered: string; missingVariables: string[] } {
  const missing = new Set<string>();
  const rendered = template.replace(PLACEHOLDER_REGEX, (_full, key: string) => {
    const val = variables[key];
    if (val === undefined) { missing.add(key); return `{{${key}}}`; }
    return options.escapeValuesAsHtml ? escapeHtml(val) : val;
  });
  return { rendered, missingVariables: Array.from(missing) };
}

export class TemplatesService {
  private readonly store = new Map<EntityId, ServiceTemplate>();
  constructor(initial: ReadonlyArray<ServiceTemplate> = []) { for (const t of initial) this.store.set(t.id, t); }
  public list(serviceCode?: MessageServiceCode): ServiceTemplate[] {
    const all = Array.from(this.store.values());
    return (serviceCode ? all.filter((t) => t.serviceCode === serviceCode) : all).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  public getById(id: EntityId): ServiceTemplate {
    const tpl = this.store.get(id);
    if (!tpl) throw new NotFoundError('ServiceTemplate', 'قالب الرسالة المطلوب');
    return tpl;
  }
  public upsert(input: TemplateUpsertInput): ServiceTemplate {
    const key = input.templateKey.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_');
    if (!key || !input.titleAr.trim() || !input.bodyAr.trim()) {
      throw new ValidationError([{ field: 'template', code: 'REQUIRED', message: 'Missing required fields.', messageAr: 'يرجى استكمال المعرف والعنوان ونص الرسالة.' }]);
    }
    const subjectAr = (input.subjectAr ?? '').trim();
    const placeholders = Array.from(new Set([...extractPlaceholders(subjectAr), ...extractPlaceholders(input.bodyAr)]));
    const updatedAt = nowIso();
    if (input.id && this.store.has(input.id)) {
      const existing = this.store.get(input.id)!;
      const next: ServiceTemplate = { ...existing, serviceCode: input.serviceCode, templateKey: key, titleAr: input.titleAr.trim(), subjectAr, bodyAr: input.bodyAr.trim(), allowedPlaceholders: placeholders, version: existing.version + 1, updatedAt };
      this.store.set(next.id, next);
      return next;
    }
    const created: ServiceTemplate = { id: generateId('tpl'), serviceCode: input.serviceCode, templateKey: key, titleAr: input.titleAr.trim(), subjectAr, bodyAr: input.bodyAr.trim(), allowedPlaceholders: placeholders, version: 1, updatedAt };
    this.store.set(created.id, created);
    return created;
  }
  public delete(id: EntityId): void {
    if (!this.store.delete(id)) throw new NotFoundError('ServiceTemplate', 'القالب');
  }
}
