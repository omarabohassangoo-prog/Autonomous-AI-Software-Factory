import type { ApiErrorDetail, ApiErrorPayload } from '../types/api.types.js';

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'IDEMPOTENCY_CONFLICT'
  | 'SESSION_EXPIRED'
  | 'ACCOUNT_LOCKED'
  | 'CSRF_INVALID'
  | 'REPOSITORY_MUTATION_FORBIDDEN'
  | 'BAD_REQUEST'
  | 'INTERNAL_ERROR';

export interface AppErrorOptions {
  readonly code: ErrorCode;
  readonly statusCode: number;
  readonly message: string;
  readonly messageAr: string;
  readonly details?: ReadonlyArray<ApiErrorDetail>;
  readonly cause?: unknown;
  readonly isOperational?: boolean;
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly messageAr: string;
  public readonly details: ReadonlyArray<ApiErrorDetail>;
  public readonly isOperational: boolean;

  constructor(options: AppErrorOptions) {
    super(options.message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'AppError';
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.messageAr = options.messageAr;
    this.details = options.details ?? [];
    this.isOperational = options.isOperational ?? true;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  public toPayload(requestId: string): ApiErrorPayload {
    return {
      code: this.code,
      message: this.message,
      messageAr: this.messageAr,
      statusCode: this.statusCode,
      details: this.details,
      requestId,
    };
  }
}

export class ValidationError extends AppError {
  constructor(details: ReadonlyArray<ApiErrorDetail>, messageAr = 'بيانات الإدخال غير صالحة.') {
    super({ code: 'VALIDATION_FAILED', statusCode: 422, message: 'Input validation failed.', messageAr, details });
    this.name = 'ValidationError';
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication is required.', messageAr = 'يرجى تسجيل الدخول للمتابعة.') {
    super({ code: 'UNAUTHORIZED', statusCode: 401, message, messageAr });
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Permission denied.', messageAr = 'ليس لديك صلاحية لتنفيذ هذا الإجراء.') {
    super({ code: 'FORBIDDEN', statusCode: 403, message, messageAr });
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource', resourceAr = 'العنصر المطلوب') {
    super({ code: 'NOT_FOUND', statusCode: 404, message: `${resource} not found.`, messageAr: `تعذر العثور على ${resourceAr}.` });
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflicting record exists.', messageAr = 'يوجد سجل مطابق بالفعل.') {
    super({ code: 'CONFLICT', statusCode: 409, message, messageAr });
    this.name = 'ConflictError';
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfterSeconds: number;
  constructor(retryAfterSeconds: number) {
    super({ code: 'RATE_LIMITED', statusCode: 429, message: 'Too many requests.', messageAr: 'تم تجاوز الحد المسموح من الطلبات. يرجى المحاولة لاحقاً.' });
    this.name = 'RateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Malformed request.', messageAr = 'الطلب المرسل غير مكتمل أو غير صحيح.') {
    super({ code: 'BAD_REQUEST', statusCode: 400, message, messageAr });
    this.name = 'BadRequestError';
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  return new AppError({
    code: 'INTERNAL_ERROR',
    statusCode: 500,
    message: 'An unexpected internal error occurred.',
    messageAr: 'حدث خطأ داخلي غير متوقع. تم تسجيل الواقعة للمراجعة.',
    isOperational: false,
    cause: error,
  });
}
