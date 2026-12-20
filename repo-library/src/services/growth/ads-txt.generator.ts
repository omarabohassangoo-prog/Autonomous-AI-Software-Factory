import type { HttpResponse } from '../../types/api.types.js';
import type { AdSenseConfig } from './adsense.config.js';
import { extractNumericPublisherId } from './adsense.config.js';

const CERTIFICATION_AUTHORITY_ID = 'f08c47fec0942fa0';

function sanitizeLine(raw: string): string {
  return raw.replace(/[\r\n\0]+/g, ' ').trim();
}

/**
 * Generates an IAB Tech Lab compliant /ads.txt payload using the configured Publisher ID.
 * Returns a safe comment header if AdSense is disabled or Publisher ID is missing/invalid.
 */
export function generateAdsTxt(config: AdSenseConfig): string {
  if (!config.enabled) {
    return '# Google AdSense is currently disabled for this deployment.\n';
  }
  const numericPubId = extractNumericPublisherId(config.publisherId);
  if (!numericPubId) {
    return '# AdSense Publisher ID is missing or invalid (expected ca-pub-XXXXXXXXXXXXXXXX).\n';
  }

  const sellerDomain = sanitizeLine(config.sellerDomain || 'google.com');
  const lines: string[] = [
    '# Authorized Digital Sellers (ads.txt)',
    `${sellerDomain}, ${numericPubId}, DIRECT, ${CERTIFICATION_AUTHORITY_ID}`,
  ];

  for (const extra of config.adsTxtExtraLines) {
    const clean = sanitizeLine(extra);
    if (clean && !clean.startsWith('#')) {
      lines.push(clean);
    } else if (clean.startsWith('#')) {
      lines.push(clean);
    }
  }

  return `${lines.join('\n')}\n`;
}

export function buildAdsTxtHttpResponse(config: AdSenseConfig): Pick<HttpResponse, 'statusCode' | 'headers' | 'rawBody'> {
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
    rawBody: generateAdsTxt(config),
  };
}
