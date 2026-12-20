/**
 * Google Analytics (GA4) React adapter with Consent Mode v2 enforcement
 * and automatic SPA route page-view tracking.
 */
import { useEffect, useMemo, useRef } from 'react';
import type { ConsentDecision } from '../../types/session-cookie.types.js';
import { readStoredConsent } from '../../security/cookie-consent.js';
import type { AnalyticsConfig } from './analytics.config.js';
import {
  buildConsentModeV2State,
  isRouteExcludedFromAnalytics,
  isValidMeasurementId,
} from './analytics.config.js';
import { AnalyticsService } from './analytics.service.js';

export interface GoogleAnalyticsProps {
  readonly config: AnalyticsConfig;
  readonly pathname: string;
  readonly pageTitle?: string;
  readonly consent?: ConsentDecision | null;
  readonly service?: AnalyticsService;
}

const GA_SCRIPT_ELEMENT_ID = 'growth-ga4-loader';

function ensureGtagStub(): void {
  if (typeof window === 'undefined') return;
  if (!Array.isArray(window.dataLayer)) {
    window.dataLayer = [];
  }
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag(...args: unknown[]): void {
      window.dataLayer?.push(args);
    };
  }
}

export function GoogleAnalytics({
  config,
  pathname,
  pageTitle,
  consent,
  service,
}: GoogleAnalyticsProps): null {
  const internalServiceRef = useRef<AnalyticsService | null>(null);
  const lastTrackedRef = useRef<string>('');
  const consentDefaultSentRef = useRef<boolean>(false);

  const analyticsService = useMemo<AnalyticsService>(() => {
    if (service) return service;
    if (!internalServiceRef.current) {
      internalServiceRef.current = new AnalyticsService(config);
    }
    return internalServiceRef.current;
  }, [service, config]);

  useEffect(() => {
    analyticsService.updateConfig(config);
  }, [analyticsService, config]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const existingScript = document.getElementById(GA_SCRIPT_ELEMENT_ID);
    if (!config.enabled || !isValidMeasurementId(config.measurementId)) {
      if (existingScript) {
        existingScript.remove();
      }
      return;
    }

    ensureGtagStub();
    const effectiveConsent = consent !== undefined ? consent : readStoredConsent();

    if (config.consentModeV2Enabled && !consentDefaultSentRef.current) {
      const defaultState = buildConsentModeV2State(effectiveConsent);
      window.gtag?.('consent', 'default', {
        ...defaultState,
        wait_for_update: 500,
      });
      consentDefaultSentRef.current = true;
    }

    if (!existingScript) {
      const script = document.createElement('script');
      script.id = GA_SCRIPT_ELEMENT_ID;
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(config.measurementId.trim())}`;
      document.head.appendChild(script);
    }

    if (!analyticsService.isInitialized()) {
      window.gtag?.('js', new Date());
      window.gtag?.('config', config.measurementId.trim(), {
        anonymize_ip: config.anonymizeIp,
        send_page_view: false,
        ...(config.debugMode ? { debug_mode: true } : {}),
      });
      analyticsService.markInitialized();
    } else if (config.consentModeV2Enabled) {
      analyticsService.applyConsentUpdate(effectiveConsent);
    }
  }, [config, consent, analyticsService]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!config.enabled || !isValidMeasurementId(config.measurementId)) return;
    if (isRouteExcludedFromAnalytics(pathname, config)) return;

    const effectiveTitle = pageTitle ?? document.title;
    const trackingKey = `${pathname}|${effectiveTitle}`;
    if (lastTrackedRef.current === trackingKey) return;

    lastTrackedRef.current = trackingKey;
    analyticsService.trackPageView(pathname, effectiveTitle);
  }, [config, pathname, pageTitle, analyticsService]);

  return null;
}
