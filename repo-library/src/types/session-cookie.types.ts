import type { EntityId, IsoDateString, Nullable } from './common.types.js';

export type CookieCategory = 'strictly_necessary' | 'functional' | 'analytics' | 'marketing';
export type SameSitePolicy = 'Strict' | 'Lax' | 'None';

export interface CookieOptions {
  readonly httpOnly: boolean;
  readonly secure: boolean;
  readonly sameSite: SameSitePolicy;
  readonly path: string;
  readonly domain?: string;
  readonly maxAgeSeconds?: number;
  readonly expiresAt?: IsoDateString;
}

export interface CookieDefinition {
  readonly name: string;
  readonly category: CookieCategory;
  readonly purposeAr: string;
  readonly purposeEn: string;
  readonly options: CookieOptions;
}

export interface ConsentDecision {
  readonly policyVersion: string;
  readonly categories: Readonly<Record<CookieCategory, boolean>>;
  readonly decidedAt: IsoDateString;
  readonly source: 'BANNER_ACCEPT_ALL' | 'BANNER_REJECT_OPTIONAL' | 'CUSTOM_PREFS';
  readonly userAgentHash: string;
}

export interface BrowserFingerprintSignals {
  readonly userAgentFamily: string;
  readonly userAgentMajorVersion: string;
  readonly acceptLanguagePrimary: string;
  readonly platformClass: 'desktop' | 'tablet' | 'mobile' | 'unknown';
  readonly timezoneOffsetMinutes: number;
}

export interface BrowserFingerprintSnapshot {
  readonly hash: string;
  readonly algorithm: 'hmac-sha256';
  readonly signals: BrowserFingerprintSignals;
  readonly capturedAt: IsoDateString;
}

export type FingerprintRiskLevel = 'MATCH' | 'LOW_DRIFT' | 'HIGH_ANOMALY';

export interface FingerprintAnomalyResult {
  readonly level: FingerprintRiskLevel;
  readonly changedSignals: ReadonlyArray<keyof BrowserFingerprintSignals>;
  readonly requireStepUpAuth: boolean;
  readonly shouldRotateSession: boolean;
}

export type SessionStatus = 'ACTIVE' | 'ROTATED' | 'EXPIRED' | 'REVOKED';
export type SessionRotationReason =
  | 'LOGIN'
  | 'PRIVILEGE_CHANGE'
  | 'PERIODIC_REFRESH'
  | 'FINGERPRINT_DRIFT'
  | 'MANUAL_SECURITY_RESET';

export interface SessionRecord {
  readonly id: EntityId;
  readonly userId: EntityId;
  readonly tokenHash: string;
  readonly refreshTokenHash: string;
  readonly status: SessionStatus;
  readonly roleSnapshot: ReadonlyArray<string>;
  readonly fingerprintHash: string;
  readonly ipHash: string;
  readonly userAgentHash: string;
  readonly createdAt: IsoDateString;
  readonly lastActiveAt: IsoDateString;
  readonly idleExpiresAt: IsoDateString;
  readonly absoluteExpiresAt: IsoDateString;
  readonly revokedAt: Nullable<IsoDateString>;
  readonly revokedReason: Nullable<string>;
  readonly rotatedFromSessionId: Nullable<EntityId>;
  readonly rotationReason: Nullable<SessionRotationReason>;
}

export interface SessionPolicy {
  readonly idleTtlMinutes: number;
  readonly absoluteTtlHours: number;
  readonly maxConcurrentSessions: number;
  readonly rotateOnLogin: boolean;
  readonly rotateOnPrivilegeChange: boolean;
  readonly refreshRotationIntervalMinutes: number;
}
