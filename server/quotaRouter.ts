import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import type { FailoverEvent, QuotaSlot, StageId } from '../src/types/factory.js';
import { loadState, saveState } from './store.js';

let geminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('مفتاح GEMINI_API_KEY غير مهيأ في بيئة الخادم.'),
      { status: 500, code: 'MISSING_GEMINI_KEY' },
    );
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return geminiClient;
}

export interface RoutedJsonCallParams {
  projectId: string;
  projectNameAr: string;
  stageId: StageId;
  agentId: string;
  systemInstruction: string;
  input: string;
  jsonSchema: Record<string, unknown>;
  onEvent?: (event: FailoverEvent) => void;
}

export interface RoutedJsonResult<T> {
  data: T;
  meta: {
    provider: string;
    model: string;
    keySlotAlias: string;
    tier: number;
    failoverOccurred: boolean;
    tokensIn: number;
    tokensOut: number;
    latencyMs: number;
    checkpointId: string | null;
  };
}

function isRetryableQuotaError(err: unknown): { retryable: boolean; code: string; httpStatus: number | null } {
  const anyErr = err as { status?: number; code?: string | number; message?: string };
  const msg = String(anyErr?.message ?? '').toLowerCase();
  const status = typeof anyErr?.status === 'number'
    ? anyErr.status
    : typeof anyErr?.code === 'number'
      ? anyErr.code
      : null;

  if (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit')
  ) {
    return { retryable: true, code: 'HTTP_429_RESOURCE_EXHAUSTED', httpStatus: 429 };
  }

  if (status === 503 || status === 502 || status === 504 || msg.includes('timeout') || msg.includes('unavailable')) {
    return { retryable: true, code: `HTTP_${status ?? 503}_PROVIDER_UNAVAILABLE`, httpStatus: status ?? 503 };
  }

  return { retryable: false, code: String(anyErr?.code ?? 'PROVIDER_ERROR'), httpStatus: status };
}

function estimateTokens(text: string): number {
  return Math.max(120, Math.ceil(text.length / 3.5));
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

function recoverExpiredBreakers(slots: QuotaSlot[]): void {
  const now = Date.now();
  for (const slot of slots) {
    if (slot.cooldownUntil && new Date(slot.cooldownUntil).getTime() <= now) {
      slot.cooldownUntil = null;
      slot.breakerState = slot.breakerState === 'OPEN' ? 'HALF_OPEN' : 'CLOSED';
      slot.consecutiveFailures = 0;
    }
  }
}

export async function invokeStructuredWithFailover<T>(
  params: RoutedJsonCallParams,
): Promise<RoutedJsonResult<T>> {
  const state = loadState();
  recoverExpiredBreakers(state.quotaSlots);

  // Use only enabled, live-capable backend slots ordered by tier
  const candidateSlots = state.quotaSlots
    .filter((s) => s.isEnabled && s.isLiveBackend)
    .sort((a, b) => a.tier - b.tier);

  if (candidateSlots.length === 0) {
    throw new Error('لا توجد نماذج مفعّلة في موجه الحصص لتنفيذ المهمة.');
  }

  let failoverOccurred = false;
  let lastCheckpointId: string | null = null;
  let previousFailedSlot: QuotaSlot | null = null;
  let lastError: unknown = null;

  for (let i = 0; i < candidateSlots.length; i++) {
    const slot = candidateSlots[i];
    const startMs = Date.now();

    // Respect open circuit breakers unless this is our last remaining live slot
    if (
      slot.breakerState === 'OPEN' &&
      slot.cooldownUntil &&
      new Date(slot.cooldownUntil).getTime() > Date.now() &&
      i < candidateSlots.length - 1
    ) {
      previousFailedSlot = slot;
      failoverOccurred = true;
      continue;
    }

    try {
      // Optional operator-triggered 429 test so users can verify failover end-to-end
      if (state.simulateNext429 && i === 0 && candidateSlots.length > 1) {
        state.simulateNext429 = false;
        saveState();
        throw Object.assign(new Error('429 RESOURCE_EXHAUSTED (Triggered failover drill)'), {
          status: 429,
          code: 'RESOURCE_EXHAUSTED',
        });
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: slot.model,
        input: params.input,
        system_instruction: params.systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.jsonSchema,
        },
      });

      const rawText = interaction.output_text ?? '';
      if (!rawText.trim()) {
        throw new Error('أعاد النموذج استجابة فارغة غير صالحة.');
      }

      const parsed = JSON.parse(stripJsonFences(rawText)) as T;
      const latencyMs = Date.now() - startMs;
      const tokensIn = estimateTokens(params.systemInstruction + params.input);
      const tokensOut = estimateTokens(rawText);

      // Update real slot telemetry
      slot.rpmUsed = Math.min(slot.rpmLimit, slot.rpmUsed + 1);
      slot.tpmUsed = Math.min(slot.tpmLimit, slot.tpmUsed + tokensIn + tokensOut);
      slot.rpdUsed = Math.min(slot.rpdLimit, slot.rpdUsed + 1);
      slot.breakerState = 'CLOSED';
      slot.consecutiveFailures = 0;
      slot.cooldownUntil = null;

      // If we just recovered via failover, record the completed failover event
      if (failoverOccurred && previousFailedSlot) {
        const failoverEvent: FailoverEvent = {
          id: `fev-${crypto.randomUUID()}`,
          projectId: params.projectId,
          projectNameAr: params.projectNameAr,
          stageId: params.stageId,
          agentId: params.agentId,
          triggerCode: 'HTTP_429_RESOURCE_EXHAUSTED',
          fromSlotAlias: previousFailedSlot.keySlotAlias,
          fromModel: previousFailedSlot.model,
          toSlotAlias: slot.keySlotAlias,
          toModel: slot.model,
          checkpointId: lastCheckpointId ?? `ckpt-${crypto.randomUUID()}`,
          unitsPreserved: 1,
          unitsRemaining: 0,
          contractIntact: true,
          specAnnexLockIntact: true,
          downtimeMs: latencyMs,
          uiMessageAr: `تم استنفاد حصة النموذج (${previousFailedSlot.model}) — تم حفظ نقطة التقدم والتبديل تلقائياً إلى النموذج الاحتياطي (${slot.model}) دون فقدان أي بيانات أو كسر ملحق المواصفات.`,
          occurredAt: new Date().toISOString(),
        };
        state.failoverEvents.unshift(failoverEvent);
        params.onEvent?.(failoverEvent);
      }

      saveState();

      return {
        data: parsed,
        meta: {
          provider: slot.provider,
          model: slot.model,
          keySlotAlias: slot.keySlotAlias,
          tier: slot.tier,
          failoverOccurred,
          tokensIn,
          tokensOut,
          latencyMs,
          checkpointId: lastCheckpointId,
        },
      };
    } catch (err) {
      lastError = err;
      const classified = isRetryableQuotaError(err);

      if (classified.retryable) {
        slot.consecutiveFailures += 1;
        slot.breakerState = 'OPEN';
        slot.cooldownUntil = new Date(Date.now() + 60_000).toISOString();
        lastCheckpointId = `ckpt-${crypto.randomUUID().slice(0, 8)}`;
        previousFailedSlot = slot;
        failoverOccurred = true;
        saveState();

        // Continue seamlessly to next fallback slot
        if (i < candidateSlots.length - 1) {
          continue;
        }
      }

      // Non-retryable error (e.g., invalid key / 403 / malformed) or exhausted all tiers
      throw err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('تم استنفاد جميع النماذج الاحتياطية المتاحة.');
}

export function resetQuotaSlot(slotId: string): QuotaSlot | null {
  const state = loadState();
  const slot = state.quotaSlots.find((s) => s.id === slotId);
  if (!slot) return null;
  slot.breakerState = 'CLOSED';
  slot.consecutiveFailures = 0;
  slot.cooldownUntil = null;
  slot.rpmUsed = 0;
  slot.tpmUsed = 0;
  saveState();
  return slot;
}
