import type { ApiErrorDetail } from '../types/api.types.js';
import type { Result } from '../types/common.types.js';
import { err, ok } from '../types/common.types.js';
import { ValidationError } from './errors.js';

export interface Validator<T> {
  parse(value: unknown, fieldPath: string): Result<T, ApiErrorDetail[]>;
}

const makeDetail = (field: string, code: string, message: string, messageAr: string): ApiErrorDetail => ({
  field, code, message, messageAr,
});

export function vString(options: { min?: number; max?: number; trim?: boolean; email?: boolean; pattern?: RegExp; labelAr?: string } = {}): Validator<string> {
  const label = options.labelAr ?? 'الحقل';
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return {
    parse(value, fieldPath) {
      if (typeof value !== 'string') {
        return err([makeDetail(fieldPath, 'INVALID_TYPE', 'Expected a string.', `${label} يجب أن يكون نصاً.`)]);
      }
      const processed = options.trim === false ? value : value.trim();
      const issues: ApiErrorDetail[] = [];
      if (options.min !== undefined && processed.length < options.min) {
        issues.push(makeDetail(fieldPath, 'TOO_SHORT', `Min ${options.min} chars.`, `${label} يجب ألا يقل عن ${options.min} أحرف.`));
      }
      if (options.max !== undefined && processed.length > options.max) {
        issues.push(makeDetail(fieldPath, 'TOO_LONG', `Max ${options.max} chars.`, `${label} يجب ألا يتجاوز ${options.max} حرفاً.`));
      }
      if (options.email && !emailRegex.test(processed)) {
        issues.push(makeDetail(fieldPath, 'INVALID_EMAIL', 'Invalid email.', 'صيغة البريد الإلكتروني غير صحيحة.'));
      }
      if (options.pattern && !options.pattern.test(processed)) {
        issues.push(makeDetail(fieldPath, 'PATTERN_MISMATCH', 'Format mismatch.', `صيغة ${label} غير مطابقة للمطلوب.`));
      }
      return issues.length > 0 ? err(issues) : ok(processed);
    },
  };
}

export function vNumber(options: { min?: number; max?: number; integer?: boolean; labelAr?: string } = {}): Validator<number> {
  const label = options.labelAr ?? 'الحقل';
  return {
    parse(value, fieldPath) {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return err([makeDetail(fieldPath, 'INVALID_NUMBER', 'Expected a number.', `${label} يجب أن يكون رقماً صالحاً.`)]);
      }
      const issues: ApiErrorDetail[] = [];
      if (options.integer && !Number.isInteger(value)) {
        issues.push(makeDetail(fieldPath, 'NOT_INTEGER', 'Expected an integer.', `${label} يجب أن يكون عدداً صحيحاً.`));
      }
      if (options.min !== undefined && value < options.min) {
        issues.push(makeDetail(fieldPath, 'NUMBER_TOO_SMALL', `Min ${options.min}.`, `${label} يجب أن يكون ${options.min} على الأقل.`));
      }
      if (options.max !== undefined && value > options.max) {
        issues.push(makeDetail(fieldPath, 'NUMBER_TOO_LARGE', `Max ${options.max}.`, `${label} يجب ألا يتجاوز ${options.max}.`));
      }
      return issues.length > 0 ? err(issues) : ok(value);
    },
  };
}

export function vBoolean(labelAr = 'الحقل'): Validator<boolean> {
  return {
    parse(value, fieldPath) {
      return typeof value === 'boolean'
        ? ok(value)
        : err([makeDetail(fieldPath, 'INVALID_BOOLEAN', 'Expected boolean.', `${labelAr} يجب أن يكون قيمة منطقية.`)]);
    },
  };
}

export function vEnum<T extends string>(allowed: ReadonlyArray<T>, labelAr = 'القيمة'): Validator<T> {
  const set = new Set<string>(allowed);
  return {
    parse(value, fieldPath) {
      return typeof value === 'string' && set.has(value)
        ? ok(value as T)
        : err([makeDetail(fieldPath, 'INVALID_ENUM', `Allowed: ${allowed.join(', ')}`, `${labelAr} غير مدعومة.`)]);
    },
  };
}

export function vOptional<T>(inner: Validator<T>): Validator<T | undefined> {
  return { parse: (v, p) => (v === undefined ? ok(undefined) : inner.parse(v, p)) };
}

export function vArray<T>(item: Validator<T>, options: { minItems?: number; maxItems?: number; labelAr?: string } = {}): Validator<T[]> {
  const label = options.labelAr ?? 'القائمة';
  return {
    parse(value, fieldPath) {
      if (!Array.isArray(value)) return err([makeDetail(fieldPath, 'INVALID_ARRAY', 'Expected array.', `${label} يجب أن تكون مصفوفة.`)]);
      const issues: ApiErrorDetail[] = [];
      if (options.minItems !== undefined && value.length < options.minItems) {
        issues.push(makeDetail(fieldPath, 'ARRAY_TOO_SHORT', `Min ${options.minItems}.`, `${label} تتطلب ${options.minItems} عناصر على الأقل.`));
      }
      if (options.maxItems !== undefined && value.length > options.maxItems) {
        issues.push(makeDetail(fieldPath, 'ARRAY_TOO_LONG', `Max ${options.maxItems}.`, `${label} تتجاوز الحد المسموح.`));
      }
      const out: T[] = [];
      value.forEach((entry, i) => {
        const res = item.parse(entry, `${fieldPath}[${i}]`);
        if (res.ok) out.push(res.value);
        else issues.push(...res.error);
      });
      return issues.length > 0 ? err(issues) : ok(out);
    },
  };
}

type SchemaShape<T extends Record<string, unknown>> = { [K in keyof T]: Validator<T[K]> };

export function vObject<T extends Record<string, unknown>>(shape: SchemaShape<T>): Validator<T> {
  return {
    parse(value, fieldPath) {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return err([makeDetail(fieldPath, 'INVALID_OBJECT', 'Expected object.', 'البيانات المرسلة يجب أن تكون كائناً صالحاً.')]);
      }
      const rec = value as Record<string, unknown>;
      const issues: ApiErrorDetail[] = [];
      const out: Partial<T> = {};
      for (const key of Object.keys(shape) as Array<keyof T>) {
        const path = fieldPath ? `${fieldPath}.${String(key)}` : String(key);
        const res = shape[key].parse(rec[String(key)], path);
        if (res.ok) out[key] = res.value;
        else issues.push(...res.error);
      }
      return issues.length > 0 ? err(issues) : ok(out as T);
    },
  };
}

export function validateOrThrow<T>(validator: Validator<T>, value: unknown, rootPath = ''): T {
  const result = validator.parse(value, rootPath);
  if (!result.ok) throw new ValidationError(result.error);
  return result.value;
}
