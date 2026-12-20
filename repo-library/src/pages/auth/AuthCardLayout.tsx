/**
 * Shared centered card layout for all authentication flows (Arabic RTL).
 */
import React from 'react';

export interface AuthCardLayoutProps {
  brandNameAr: string;
  titleAr: string;
  subtitleAr?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const AuthCardLayout: React.FC<AuthCardLayoutProps> = ({
  brandNameAr,
  titleAr,
  subtitleAr,
  children,
  footer,
}) => (
  <div
    dir="rtl"
    className="flex min-h-[calc(100vh-4rem)] w-full items-center justify-center bg-[var(--color-bg)] px-4 py-10"
  >
    <div className="w-full max-w-md space-y-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
      <header className="space-y-1.5 text-center">
        <p className="text-xs font-semibold text-[var(--color-primary)]">{brandNameAr}</p>
        <h1 className="text-2xl font-bold text-[var(--color-text)]">{titleAr}</h1>
        {subtitleAr && (
          <p className="text-sm text-[var(--color-text-muted)]">{subtitleAr}</p>
        )}
      </header>

      <div>{children}</div>

      {footer && (
        <footer className="border-t border-[var(--color-border)] pt-4 text-center text-xs text-[var(--color-text-muted)]">
          {footer}
        </footer>
      )}
    </div>
  </div>
);
