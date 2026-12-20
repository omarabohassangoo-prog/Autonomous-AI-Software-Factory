import type {
  BrowserFingerprintSignals,
  BrowserFingerprintSnapshot,
  FingerprintAnomalyResult,
  FingerprintRiskLevel,
} from '../types/session-cookie.types.js';
import { hmacSha256Hex, nowIso, timingSafeEqualHex } from '../core/helper.js';

function parseUserAgent(rawUa: string): { family: string; majorVersion: string } {
  const ua = rawUa.toLowerCase();
  const matchers: ReadonlyArray<{ family: string; regex: RegExp }> = [
    { family: 'edge', regex: /edg\/(\d+)/ },
    { family: 'opera', regex: /opr\/(\d+)/ },
    { family: 'firefox', regex: /firefox\/(\d+)/ },
    { family: 'chrome', regex: /chrome\/(\d+)/ },
    { family: 'safari', regex: /version\/(\d+).*safari/ },
  ];
  for (const m of matchers) {
    const match = m.regex.exec(ua);
    if (match?.[1]) return { family: m.family, majorVersion: match[1] };
  }
  return { family: 'other', majorVersion: '0' };
}

function detectPlatformClass(rawUa: string): BrowserFingerprintSignals['platformClass'] {
  const ua = rawUa.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua)) return 'tablet';
  if (/mobi|android|iphone|ipod|blackberry|iemobile/.test(ua)) return 'mobile';
  if (/windows|macintosh|mac os x|linux|cros/.test(ua)) return 'desktop';
  return 'unknown';
}

export function extractFingerprintSignals(input: {
  userAgent: string | undefined;
  acceptLanguage: string | undefined;
  timezoneOffsetMinutes?: number;
}): BrowserFingerprintSignals {
  const ua = input.userAgent ?? '';
  const { family, majorVersion } = parseUserAgent(ua);
  const rawTz = input.timezoneOffsetMinutes ?? 0;
  return {
    userAgentFamily: family,
    userAgentMajorVersion: majorVersion,
    acceptLanguagePrimary: (input.acceptLanguage?.split(',')[0]?.split(';')[0]?.trim().toLowerCase() ?? 'ar').slice(0, 5) || 'ar',
    platformClass: detectPlatformClass(ua),
    timezoneOffsetMinutes: Number.isFinite(rawTz) ? Math.max(-720, Math.min(840, Math.round(rawTz))) : 0,
  };
}

export function canonicalizeSignals(s: BrowserFingerprintSignals): string {
  return [s.userAgentFamily, s.userAgentMajorVersion, s.acceptLanguagePrimary, s.platformClass, String(s.timezoneOffsetMinutes)].join('|');
}

export function createFingerprintSnapshot(signals: BrowserFingerprintSignals, hmacSecret: string): BrowserFingerprintSnapshot {
  return { hash: hmacSha256Hex(canonicalizeSignals(signals), hmacSecret), algorithm: 'hmac-sha256', signals, capturedAt: nowIso() };
}

export function verifyFingerprintHash(storedHash: string, candidate: BrowserFingerprintSignals, hmacSecret: string): boolean {
  return timingSafeEqualHex(storedHash, hmacSha256Hex(canonicalizeSignals(candidate), hmacSecret));
}

export function evaluateFingerprintAnomaly(baseline: BrowserFingerprintSignals, current: BrowserFingerprintSignals): FingerprintAnomalyResult {
  const changedSignals: Array<keyof BrowserFingerprintSignals> = [];
  if (baseline.userAgentFamily !== current.userAgentFamily) changedSignals.push('userAgentFamily');
  if (baseline.userAgentMajorVersion !== current.userAgentMajorVersion) changedSignals.push('userAgentMajorVersion');
  if (baseline.acceptLanguagePrimary !== current.acceptLanguagePrimary) changedSignals.push('acceptLanguagePrimary');
  if (baseline.platformClass !== current.platformClass) changedSignals.push('platformClass');
  if (baseline.timezoneOffsetMinutes !== current.timezoneOffsetMinutes) changedSignals.push('timezoneOffsetMinutes');

  let level: FingerprintRiskLevel = 'MATCH';
  let requireStepUpAuth = false;
  let shouldRotateSession = false;
  if (changedSignals.includes('platformClass') || changedSignals.includes('userAgentFamily') || changedSignals.length >= 3) {
    level = 'HIGH_ANOMALY'; requireStepUpAuth = true; shouldRotateSession = true;
  } else if (changedSignals.length > 0) {
    level = 'LOW_DRIFT'; shouldRotateSession = true;
  }
  return { level, changedSignals, requireStepUpAuth, shouldRotateSession };
}
