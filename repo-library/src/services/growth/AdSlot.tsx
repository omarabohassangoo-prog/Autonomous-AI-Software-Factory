/**
 * Responsive Google AdSense AdSlot component.
 * Honors global & slot exclusions, breakpoint visibility, CMP consent, and test/sandbox mode.
 */
import React, { useEffect, useRef } from 'react';
import type { BreakpointTarget, Nullable } from '../../types/common.types.js';
import type { ConsentDecision } from '../../types/session-cookie.types.js';
import { readStoredConsent } from '../../security/cookie-consent.js';
import type { AdSenseConfig, AdSlotConfig } from './adsense.config.js';
import {
  AD_PLACEMENT_ZONE_LABELS_AR,
  isValidPublisherId,
  shouldDisplayAdSense,
} from './adsense.config.js';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

export interface AdSlotProps {
  readonly config: AdSenseConfig;
  readonly slot: AdSlotConfig;
  readonly pathname: string;
  readonly userRole?: Nullable<string>;
  readonly consent?: ConsentDecision | null;
  readonly className?: string;
}

function breakpointVisibilityClasses(visible: ReadonlyArray<BreakpointTarget>): string {
  const hasPhone = visible.includes('PHONE_320');
  const hasTablet = visible.includes('TABLET_768');
  const hasDesktop = visible.includes('DESKTOP_1280');

  if (hasPhone && hasTablet && hasDesktop) return 'block';
  const classes: string[] = [];
  classes.push(hasPhone ? 'block' : 'hidden');
  classes.push(hasTablet ? 'md:block' : 'md:hidden');
  classes.push(hasDesktop ? 'lg:block' : 'lg:hidden');
  return classes.join(' ');
}

export const AdSlot: React.FC<AdSlotProps> = ({
  config,
  slot,
  pathname,
  userRole = null,
  consent,
  className = '',
}) => {
  const pushedRef = useRef<boolean>(false);
  const effectiveConsent = consent !== undefined ? consent : readStoredConsent();
  const check = shouldDisplayAdSense({
    config,
    slot,
    pathname,
    userRole,
    consent: effectiveConsent,
  });

  useEffect(() => {
    if (!check.allowed || config.testMode || !isValidPublisherId(config.publisherId)) return;
    if (pushedRef.current || typeof window === 'undefined') return;
    try {
      window.adsbygoogle = window.adsbygoogle ?? [];
      window.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // Ignore blocked ad scripts gracefully
    }
  }, [check.allowed, config.testMode, config.publisherId, slot.slotId]);

  if (!check.allowed || slot.visibleBreakpoints.length === 0) {
    return null;
  }

  const visClass = breakpointVisibilityClasses(slot.visibleBreakpoints);
  const zoneLabel = AD_PLACEMENT_ZONE_LABELS_AR[slot.zone];
  const stickyClass =
    slot.zone === 'sticky_mobile'
      ? 'fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-surface)] p-2 lg:hidden'
      : '';

  if (config.testMode || !isValidPublisherId(config.publisherId)) {
    return (
      <aside
        dir="rtl"
        aria-label={`مساحة إعلانية تجريبية: ${zoneLabel}`}
        className={`${visClass} ${stickyClass} ${className}`}
      >
        <div className="flex min-h-[72px] flex-col items-center justify-center rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface-alt)] px-4 py-3 text-center text-xs text-[var(--color-text-muted)]">
          <span className="font-semibold text-[var(--color-text)]">
            وضع الاختبار الإعلاني · {zoneLabel}
          </span>
          <span dir="ltr" className="mt-0.5 font-mono text-[10px]">
            slot: {slot.slotId} · format: {slot.format}
          </span>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label={`إعلان: ${zoneLabel}`}
      className={`${visClass} ${stickyClass} ${className}`}
    >
      <ins
        className="adsbygoogle block"
        data-ad-client={config.publisherId}
        data-ad-slot={slot.slotId}
        data-ad-format={slot.format}
        data-full-width-responsive={slot.fullWidthResponsive ? 'true' : 'false'}
      />
    </aside>
  );
};
