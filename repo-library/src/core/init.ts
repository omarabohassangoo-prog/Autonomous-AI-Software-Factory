import type { IsoDateString } from '../types/common.types.js';
import { AuditLogger, InMemoryAuditSink, type AuditSink } from './audit.js';
import { loadConfig, type AppConfig, type EnvSource } from './config.js';
import { nowIso } from './helper.js';

export type LifecyclePhase = 'CREATED' | 'BOOTING' | 'READY' | 'SHUTTING_DOWN' | 'STOPPED';

export interface LifecycleHook {
  readonly name: string;
  onStart?(): Promise<void>;
  onStop?(): Promise<void>;
}

export interface AppContainer {
  readonly config: AppConfig;
  readonly audit: AuditLogger;
  readonly startedAt: IsoDateString;
  getPhase(): LifecyclePhase;
  registerHook(hook: LifecycleHook): void;
  boot(): Promise<void>;
  shutdown(): Promise<void>;
}

export function createAppContainer(options: { envSource?: EnvSource; auditSink?: AuditSink } = {}): AppContainer {
  const config = loadConfig(options.envSource);
  const audit = new AuditLogger(options.auditSink ?? new InMemoryAuditSink());
  const hooks: LifecycleHook[] = [];
  let phase: LifecyclePhase = 'CREATED';
  let startedAt: IsoDateString = nowIso();

  return {
    config,
    audit,
    get startedAt() { return startedAt; },
    getPhase: () => phase,
    registerHook(hook) {
      if (phase !== 'CREATED') throw new Error(`Cannot register hook "${hook.name}" after boot.`);
      hooks.push(hook);
    },
    async boot() {
      if (phase === 'READY') return;
      phase = 'BOOTING';
      startedAt = nowIso();
      for (const hook of hooks) if (hook.onStart) await hook.onStart();
      phase = 'READY';
      await audit.log({ actorId: null, actorRole: 'system', action: 'SYSTEM_BOOT', resourceType: 'application', resourceId: config.appName, outcome: 'SUCCESS', requestId: 'boot', ipHash: null, summaryAr: `تم تشغيل النظام (${config.appNameAr}) بنجاح.` });
    },
    async shutdown() {
      if (phase === 'STOPPED' || phase === 'SHUTTING_DOWN') return;
      phase = 'SHUTTING_DOWN';
      for (let i = hooks.length - 1; i >= 0; i -= 1) if (hooks[i].onStop) await hooks[i].onStop!();
      phase = 'STOPPED';
      await audit.log({ actorId: null, actorRole: 'system', action: 'SYSTEM_SHUTDOWN', resourceType: 'application', resourceId: config.appName, outcome: 'SUCCESS', requestId: 'shutdown', ipHash: null, summaryAr: `تم إيقاف النظام (${config.appNameAr}) بأمان.` });
    },
  };
}
