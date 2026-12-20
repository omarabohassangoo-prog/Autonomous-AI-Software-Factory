/**
 * Consent-aware Google AdSense script loader injected into <head>
 * only when enabled, permitted by Cookie Consent (CMP), and outside excluded routes/roles.
 */
import { useEffect } from 'react';
import type { Nullable } from '../../types/common.types.js';
import type { ConsentDecision } from '../../types/session-cookie.types.js';
import { readStoredConsent } from '../../security/cookie-consent.js';
import type { AdSenseConfig } from './adsense.config.js';
import { isValidPublisherId, shouldDisplayAdSense } from './adsense.config.js';

export interface AdSenseScriptProps {
  readonly config: AdSenseConfig;
  readonly pathname: string;
  readonly userRole?: Nullable<string>;
  readonly consent?: ConsentDecision | null;
}

const SCRIPT_ELEMENT_ID = 'growth-adsense-loader';

export function AdSenseScript({
  config,
  pathname,
  userRole = null,
  consent,
}: AdSenseScriptProps): null {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const effectiveConsent = consent !== undefined ? consent : readStoredConsent();
    const check = shouldDisplayAdSense({
      config,
      pathname,
      userRole,
      consent: effectiveConsent,
    });

    const existing = document.getElementById(SCRIPT_ELEMENT_ID);
    if (!check.allowed || config.testMode || !isValidPublisherId(config.publisherId)) {
      if (existing) existing.remove();
      return;
    }

    if (existing) return;

    const script = document.createElement('script');
    script.id = SCRIPT_ELEMENT_ID;
    script.async = true;
    script.crossOrigin = 'anonymous';
    const baseSrc = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(config.publisherId)}`;
    script.src = baseSrc;
    if (config.autoAdsEnabled) {
      script.setAttribute('data-ad-auto', 'true');
    }
    document.head.appendChild(script);
  }, [config, pathname, userRole, consent]);

  return null;
}
