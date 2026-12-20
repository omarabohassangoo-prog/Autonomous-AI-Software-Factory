/**
 * <footer> — Multi-Column RTL Footer
 * Driven directly by navigation.registry.ts: brand summary, social links,
 * grouped internal links, mandatory legal links, cookie preferences trigger,
 * system version badge, and bottom AdSense slot excluded on dashboards/auth.
 */
import React, { useMemo } from 'react';
import type { ConsentDecision } from '../types/session-cookie.types.js';
import type { AdSenseConfig, AdSlotConfig } from '../services/growth/adsense.config.js';
import { AdSlot } from '../services/growth/AdSlot.js';
import type { NavigationRegistryEntry } from '../seo/spider/navigation.registry.js';
import { NAVIGATION_REGISTRY } from '../seo/spider/navigation.registry.js';
import { useLocale } from '../theme/LocaleProvider.js';

export interface SocialLinkItem {
  readonly id: string;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly href: string;
}

export interface AppFooterProps {
  readonly currentPath: string;
  readonly brandName?: string;
  readonly brandSummaryAr?: string;
  readonly brandSummaryEn?: string;
  readonly systemVersion?: string;
  readonly navigationRegistry?: ReadonlyArray<NavigationRegistryEntry>;
  readonly socialLinks?: ReadonlyArray<SocialLinkItem>;
  readonly adsenseConfig?: AdSenseConfig;
  readonly adSlots?: ReadonlyArray<AdSlotConfig>;
  readonly userRole?: string | null;
  readonly consent?: ConsentDecision | null;
  readonly variant?: 'public' | 'dashboard' | 'auth';
  readonly onNavigate?: (path: string) => void;
  readonly onOpenCookiePrefs?: () => void;
}

export const AppFooter: React.FC<AppFooterProps> = ({
  currentPath,
  brandName,
  brandSummaryAr = 'منصة عربية متكاملة مبنية بمعايير الأمان والأداء وإمكانية الوصول وتوافق كامل مع RTL.',
  brandSummaryEn = 'Enterprise Arabic RTL platform built for security, performance, and accessibility.',
  systemVersion = 'v1.1.0',
  navigationRegistry = NAVIGATION_REGISTRY,
  socialLinks = [],
  adsenseConfig,
  adSlots = [],
  userRole = null,
  consent,
  variant = 'public',
  onNavigate,
  onOpenCookiePrefs,
}) => {
  const { locale, dir, dict } = useLocale();
  const isAr = locale === 'ar';
  const effectiveBrand = brandName ?? dict.brandName;

  const groupedLinks = useMemo(() => {
    const visible = navigationRegistry
      .filter((entry) => entry.showInFooter)
      .sort((a, b) => a.order - b.order);

    return {
      publicLinks: visible.filter((e) => e.footerGroup === 'public'),
      serviceLinks: visible.filter((e) => e.footerGroup === 'services'),
      supportLinks: visible.filter((e) => e.footerGroup === 'support'),
      legalLinks: visible.filter((e) => e.footerGroup === 'legal'),
    };
  }, [navigationRegistry]);

  const footerBottomSlot = useMemo(
    () => adSlots.find((s) => s.zone === 'footer_bottom' && s.enabled) ?? null,
    [adSlots],
  );

  const allowFooterAd =
    variant === 'public' && Boolean(adsenseConfig && footerBottomSlot);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string): void => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const renderLinkColumn = (
    titleAr: string,
    titleEn: string,
    links: ReadonlyArray<NavigationRegistryEntry>,
  ) => {
    if (links.length === 0) return null;
    return (
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-[var(--color-text)]">
          {isAr ? titleAr : titleEn}
        </h3>
        <ul className="space-y-2 text-xs text-[var(--color-text-muted)]">
          {links.map((item) => (
            <li key={item.id}>
              <a
                href={item.path}
                onClick={(e) => handleLinkClick(e, item.path)}
                className="transition hover:text-[var(--color-primary)] hover:underline"
              >
                {item.label[locale]}
              </a>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <footer
      dir={dir}
      className="w-full border-t border-[var(--color-border)] bg-[var(--color-surface)]"
    >
      {allowFooterAd && adsenseConfig && footerBottomSlot && (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <AdSlot
            config={adsenseConfig}
            slot={footerBottomSlot}
            pathname={currentPath}
            userRole={userRole}
            consent={consent}
          />
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-3 lg:col-span-2">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className="text-base font-bold text-[var(--color-text)]"
            >
              {effectiveBrand}
            </a>
            <p className="max-w-sm text-xs leading-relaxed text-[var(--color-text-muted)]">
              {isAr ? brandSummaryAr : brandSummaryEn}
            </p>
            {socialLinks.length > 0 && (
              <ul className="flex flex-wrap gap-2 pt-1">
                {socialLinks.map((social) => (
                  <li key={social.id}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--color-border)] px-3 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]"
                    >
                      {isAr ? social.labelAr : social.labelEn}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {renderLinkColumn('صفحات عامة', 'Public Pages', groupedLinks.publicLinks)}
          {renderLinkColumn('الخدمات', 'Services', groupedLinks.serviceLinks)}
          {renderLinkColumn('الدعم والمساعدة', 'Support & FAQ', groupedLinks.supportLinks)}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--color-border)] pt-6 text-xs text-[var(--color-text-muted)]">
          <div className="flex flex-wrap items-center gap-4">
            {groupedLinks.legalLinks.map((legal) => (
              <a
                key={legal.id}
                href={legal.path}
                onClick={(e) => handleLinkClick(e, legal.path)}
                className="transition hover:text-[var(--color-primary)] hover:underline"
              >
                {legal.label[locale]}
              </a>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenCookiePrefs}
              className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-surface-alt)]"
            >
              {isAr ? 'إعدادات ملفات تعريف الارتباط' : 'Cookie Preferences'}
            </button>
            <span
              dir="ltr"
              className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-2 py-1 font-mono text-[11px] font-semibold text-[var(--color-text)]"
            >
              {systemVersion}
            </span>
          </div>
        </div>

        <p className="mt-4 text-xs text-[var(--color-text-muted)]">
          © {new Date().getFullYear()} {effectiveBrand}. {dict.rightsReserved}
        </p>
      </div>
    </footer>
  );
};
