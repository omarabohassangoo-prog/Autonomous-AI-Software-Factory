import type { EnvironmentMode, LocaleCode } from '../types/common.types.js';

export interface DatabaseConfig {
  readonly engine: 'postgresql' | 'mysql' | 'mariadb' | 'sqlite';
  readonly url: string;
  readonly poolMin: number;
  readonly poolMax: number;
  readonly sslEnabled: boolean;
}

export interface SecurityConfig {
  readonly sessionSecret: string;
  readonly fingerprintHmacKey: string;
  readonly encryptionKeyHex: string;
  readonly allowedOrigins: ReadonlyArray<string>;
  readonly maxLoginAttempts: number;
  readonly lockoutCooldownMinutes: number;
  readonly sessionIdleTtlMinutes: number;
  readonly sessionAbsoluteTtlHours: number;
  readonly cookieSecure: boolean;
}

export interface ApiConfig {
  readonly version: string;
  readonly basePath: string;
  readonly defaultPageSize: number;
  readonly maxPageSize: number;
  readonly requestTimeoutMs: number;
  readonly idempotencyTtlSeconds: number;
  readonly rateLimitWindowSeconds: number;
  readonly rateLimitMaxRequests: number;
}

export interface AppConfig {
  readonly appName: string;
  readonly appNameAr: string;
  readonly env: EnvironmentMode;
  readonly port: number;
  readonly defaultLocale: LocaleCode;
  readonly supportedLocales: ReadonlyArray<LocaleCode>;
  readonly database: DatabaseConfig;
  readonly security: SecurityConfig;
  readonly api: ApiConfig;
}

export type EnvSource = Readonly<Record<string, string | undefined>>;

function parsePositiveInt(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid positive integer for configuration variable: ${name}`);
  }
  return parsed;
}

function parseBoolean(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw.trim() === '') return fallback;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
  if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  return fallback;
}

function parseEnvironment(raw: string | undefined): EnvironmentMode {
  const n = (raw ?? 'development').trim().toLowerCase();
  return n === 'development' || n === 'staging' || n === 'production' || n === 'test' ? n : 'development';
}

function parseDatabaseEngine(raw: string | undefined): DatabaseConfig['engine'] {
  const n = (raw ?? 'postgresql').trim().toLowerCase();
  return n === 'postgresql' || n === 'mysql' || n === 'mariadb' || n === 'sqlite' ? n : 'postgresql';
}

function parseCsvList(raw: string | undefined, fallback: ReadonlyArray<string>): ReadonlyArray<string> {
  if (!raw || raw.trim() === '') return fallback;
  const items = raw.split(',').map((e) => e.trim()).filter((e) => e.length > 0);
  return items.length > 0 ? items : fallback;
}

function requireSecret(env: EnvironmentMode, raw: string | undefined, name: string, devFallback: string): string {
  const value = raw?.trim();
  if (value && value.length >= 16) return value;
  if (env === 'production' || env === 'staging') {
    throw new Error(`Missing or weak required secret "${name}" (min 16 chars) in ${env}.`);
  }
  return devFallback;
}

export function loadConfig(source: EnvSource = process.env): AppConfig {
  const env = parseEnvironment(source.NODE_ENV);
  const defaultLocale: LocaleCode = source.DEFAULT_LOCALE === 'en' ? 'en' : 'ar';

  return Object.freeze({
    appName: source.APP_NAME?.trim() || 'AI Software Factory App',
    appNameAr: source.APP_NAME_AR?.trim() || 'نظام مصنع البرمجيات الذكي',
    env,
    port: parsePositiveInt(source.PORT, 3000, 'PORT'),
    defaultLocale,
    supportedLocales: ['ar', 'en'] as const,
    database: {
      engine: parseDatabaseEngine(source.DB_ENGINE),
      url: source.DATABASE_URL?.trim() || 'sqlite://./data/app.db',
      poolMin: parsePositiveInt(source.DB_POOL_MIN, 2, 'DB_POOL_MIN'),
      poolMax: parsePositiveInt(source.DB_POOL_MAX, 20, 'DB_POOL_MAX'),
      sslEnabled: parseBoolean(source.DB_SSL, env === 'production'),
    },
    security: {
      sessionSecret: requireSecret(env, source.SESSION_SECRET, 'SESSION_SECRET', 'dev-only-session-secret-change-in-prod-01'),
      fingerprintHmacKey: requireSecret(env, source.FINGERPRINT_HMAC_KEY, 'FINGERPRINT_HMAC_KEY', 'dev-only-fingerprint-hmac-change-in-prod'),
      encryptionKeyHex: requireSecret(env, source.ENCRYPTION_KEY_HEX, 'ENCRYPTION_KEY_HEX', '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
      allowedOrigins: parseCsvList(source.CORS_ALLOWED_ORIGINS, ['http://localhost:3000']),
      maxLoginAttempts: parsePositiveInt(source.AUTH_MAX_LOGIN_ATTEMPTS, 5, 'AUTH_MAX_LOGIN_ATTEMPTS'),
      lockoutCooldownMinutes: parsePositiveInt(source.AUTH_LOCKOUT_MINUTES, 15, 'AUTH_LOCKOUT_MINUTES'),
      sessionIdleTtlMinutes: parsePositiveInt(source.SESSION_IDLE_TTL_MIN, 30, 'SESSION_IDLE_TTL_MIN'),
      sessionAbsoluteTtlHours: parsePositiveInt(source.SESSION_ABSOLUTE_TTL_HOURS, 24, 'SESSION_ABSOLUTE_TTL_HOURS'),
      cookieSecure: parseBoolean(source.COOKIE_SECURE, env === 'production' || env === 'staging'),
    },
    api: {
      version: source.API_VERSION?.trim() || 'v1',
      basePath: source.API_BASE_PATH?.trim() || '/api/v1',
      defaultPageSize: parsePositiveInt(source.API_DEFAULT_PAGE_SIZE, 20, 'API_DEFAULT_PAGE_SIZE'),
      maxPageSize: parsePositiveInt(source.API_MAX_PAGE_SIZE, 100, 'API_MAX_PAGE_SIZE'),
      requestTimeoutMs: parsePositiveInt(source.API_TIMEOUT_MS, 15_000, 'API_TIMEOUT_MS'),
      idempotencyTtlSeconds: parsePositiveInt(source.IDEMPOTENCY_TTL_SECONDS, 86_400, 'IDEMPOTENCY_TTL_SECONDS'),
      rateLimitWindowSeconds: parsePositiveInt(source.RATE_LIMIT_WINDOW_SECONDS, 60, 'RATE_LIMIT_WINDOW_SECONDS'),
      rateLimitMaxRequests: parsePositiveInt(source.RATE_LIMIT_MAX_REQUESTS, 120, 'RATE_LIMIT_MAX_REQUESTS'),
    },
  });
}
