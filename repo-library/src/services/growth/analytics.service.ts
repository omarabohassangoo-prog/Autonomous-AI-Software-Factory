import type { ConsentDecision } from '../../types/session-cookie.types.js';
import type { AnalyticsConfig } from './analytics.config.js';
import {
  buildConsentModeV2State,
  isRouteExcludedFromAnalytics,
  isValidMeasurementId,
} from './analytics.config.js';

export type AnalyticsEventParams = Readonly<Record<string, string | number | boolean>>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export class AnalyticsService {
  private config: AnalyticsConfig;
  private initialized = false;

  constructor(initialConfig: AnalyticsConfig) {
    this.config = initialConfig;
  }

  public updateConfig(nextConfig: AnalyticsConfig): void {
    this.config = nextConfig;
  }

  public isReady(pathname?: string): boolean {
    if (!this.config.enabled) return false;
    if (!isValidMeasurementId(this.config.measurementId)) return false;
    if (pathname && isRouteExcludedFromAnalytics(pathname, this.config)) return false;
    return true;
  }

  public applyConsentUpdate(decision: ConsentDecision | null): void {
    if (typeof window === 'undefined' || !this.config.consentModeV2Enabled) return;
    if (typeof window.gtag !== 'function') return;
    const state = buildConsentModeV2State(decision);
    window.gtag('consent', 'update', state);
  }

  public markInitialized(): void {
    this.initialized = true;
  }

  public isInitialized(): boolean {
    return this.initialized;
  }

  public trackPageView(pathname: string, title?: string): void {
    if (!this.isReady(pathname) || typeof window === 'undefined') return;
    if (typeof window.gtag !== 'function') return;
    window.gtag('event', 'page_view', {
      page_path: pathname,
      page_title: title ?? document.title,
      ...(this.config.debugMode ? { debug_mode: true } : {}),
    });
  }

  public trackEvent(
    eventName: string,
    params: AnalyticsEventParams = {},
    currentPathname?: string,
  ): void {
    if (!this.isReady(currentPathname) || typeof window === 'undefined') return;
    const safeName = eventName.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 40);
    if (!safeName || typeof window.gtag !== 'function') return;
    window.gtag('event', safeName, {
      ...params,
      ...(this.config.debugMode ? { debug_mode: true } : {}),
    });
  }

  public trackConversion(params: {
    readonly conversionName: string;
    readonly value: number;
    readonly currency: string;
    readonly transactionId?: string;
    readonly currentPathname?: string;
  }): void {
    this.trackEvent(
      params.conversionName,
      {
        value: params.value,
        currency: params.currency.toUpperCase(),
        ...(params.transactionId ? { transaction_id: params.transactionId } : {}),
      },
      params.currentPathname,
    );
  }

  public trackSearch(searchTerm: string, resultCount?: number, currentPathname?: string): void {
    this.trackEvent(
      'search',
      {
        search_term: searchTerm.slice(0, 100),
        ...(resultCount !== undefined ? { result_count: resultCount } : {}),
      },
      currentPathname,
    );
  }

  public trackFormSubmit(formId: string, succeeded: boolean, currentPathname?: string): void {
    this.trackEvent(
      'form_submit',
      {
        form_id: formId.slice(0, 64),
        succeeded,
      },
      currentPathname,
    );
  }

  public trackDownload(fileName: string, fileExtension: string, currentPathname?: string): void {
    this.trackEvent(
      'file_download',
      {
        file_name: fileName.slice(0, 120),
        file_extension: fileExtension.slice(0, 12),
      },
      currentPathname,
    );
  }
}
