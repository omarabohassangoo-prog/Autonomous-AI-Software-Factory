import type { HttpMethod, MiddlewareFn } from '../types/api.types.js';
import { AppError } from '../core/errors.js';
import { generateSecureToken, hmacSha256Hex, timingSafeEqualHex } from '../core/helper.js';
import { parseCookieHeader, serializeCookie } from './cookie-consent.js';

export const CSRF_COOKIE_NAME = 'csrf_token';
export const CSRF_HEADER_NAME = 'x-csrf-token';
const SAFE_METHODS: ReadonlySet<HttpMethod> = new Set(['GET', 'HEAD', 'OPTIONS']);

export function issueCsrfToken(secret: string): { rawToken: string; signedCookieValue: string } {
  const nonce = generateSecureToken(24);
  return { rawToken: nonce, signedCookieValue: `${nonce}.${hmacSha256Hex(nonce, secret)}` };
}

export function verifyCsrfPair(signedCookieValue: string | undefined, headerToken: string | undefined, secret: string): boolean {
  if (!signedCookieValue || !headerToken) return false;
  const [nonce, cookieSig] = signedCookieValue.split('.');
  if (!nonce || !cookieSig) return false;
  if (!timingSafeEqualHex(cookieSig, hmacSha256Hex(nonce, secret))) return false;
  return timingSafeEqualHex(hmacSha256Hex(nonce, secret), hmacSha256Hex(headerToken.trim(), secret));
}

export function createCsrfMiddleware(config: { secret: string; secureCookie: boolean; cookieName?: string; headerName?: string }): MiddlewareFn {
  const cookieName = config.cookieName ?? CSRF_COOKIE_NAME;
  const headerName = config.headerName ?? CSRF_HEADER_NAME;
  return async (req, res, next) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    if (SAFE_METHODS.has(req.method)) {
      if (!cookies[cookieName]) {
        const { signedCookieValue } = issueCsrfToken(config.secret);
        res.headers['Set-Cookie'] = serializeCookie(cookieName, signedCookieValue, { httpOnly: false, secure: config.secureCookie, sameSite: 'Strict', path: '/', maxAgeSeconds: 86_400 });
      }
      await next();
      return;
    }
    if (!verifyCsrfPair(cookies[cookieName], req.headers[headerName], config.secret)) {
      throw new AppError({ code: 'CSRF_INVALID', statusCode: 403, message: 'Invalid CSRF token.', messageAr: 'تعذر التحقق من رمز الحماية الأمني (CSRF).' });
    }
    await next();
  };
}
