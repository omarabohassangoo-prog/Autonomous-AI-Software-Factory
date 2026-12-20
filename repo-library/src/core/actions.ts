import type { JsonObject, Nullable } from '../types/common.types.js';
import type { AuthContext } from '../types/user-rbac.types.js';
import type { AuditLogger } from './audit.js';
import { toAppError } from './errors.js';

export interface ActionExecutionContext {
  readonly actor: Nullable<AuthContext>;
  readonly requestId: string;
  readonly correlationId: string;
  readonly ipHash: Nullable<string>;
}

export interface ActionDefinition<TInput, TOutput> {
  readonly actionName: string;
  readonly resourceType: string;
  readonly summaryAr: string;
  readonly resolveResourceId?: (input: TInput, output: TOutput | null) => Nullable<string>;
  readonly execute: (input: TInput, ctx: ActionExecutionContext) => Promise<TOutput>;
  readonly metadata?: (input: TInput) => JsonObject;
}

export async function executeAction<TInput, TOutput>(
  definition: ActionDefinition<TInput, TOutput>,
  input: TInput,
  ctx: ActionExecutionContext,
  audit: AuditLogger,
): Promise<TOutput> {
  const startedAt = Date.now();
  try {
    const result = await definition.execute(input, ctx);
    await audit.log({
      actorId: ctx.actor?.userId ?? null,
      actorRole: ctx.actor?.primaryRoleKey ?? null,
      action: definition.actionName,
      resourceType: definition.resourceType,
      resourceId: definition.resolveResourceId ? definition.resolveResourceId(input, result) : null,
      outcome: 'SUCCESS',
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
      summaryAr: definition.summaryAr,
      metadata: { correlationId: ctx.correlationId, durationMs: Date.now() - startedAt, ...(definition.metadata ? definition.metadata(input) : {}) },
    });
    return result;
  } catch (rawError) {
    const appError = toAppError(rawError);
    await audit.log({
      actorId: ctx.actor?.userId ?? null,
      actorRole: ctx.actor?.primaryRoleKey ?? null,
      action: definition.actionName,
      resourceType: definition.resourceType,
      resourceId: definition.resolveResourceId ? definition.resolveResourceId(input, null) : null,
      outcome: appError.statusCode === 403 ? 'DENIED' : 'FAILURE',
      severity: appError.statusCode >= 500 ? 'CRITICAL' : 'WARN',
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
      summaryAr: `${definition.summaryAr} (تعذر التنفيذ: ${appError.messageAr})`,
      metadata: { correlationId: ctx.correlationId, durationMs: Date.now() - startedAt, errorCode: appError.code, statusCode: appError.statusCode },
    });
    throw appError;
  }
}
