import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { LocaleCode, TextDirection } from '../types/common.types.js';

export const LOCALE_STORAGE_KEY = 'factory_ui_locale_v1';
export interface UiDictionary { readonly brandName: string; readonly signIn: string; readonly signOut: string; readonly cookiePreferences: string; readonly rightsReserved: string; }

const DICTS: Readonly<Record<LocaleCode, UiDictionary>> = {
  ar: { brandName: 'المنصة الذكية', signIn: 'تسجيل الدخول', signOut: 'تسجيل الخروج', cookiePreferences: 'تفضيلات الكوكيز', rightsReserved: 'جميع الحقوق محفوظة.' },
  en: { brandName: 'Smart Platform', signIn: 'Sign In', signOut: 'Sign Out', cookiePreferences: 'Cookie Preferences', rightsReserved: 'All rights reserved.' },
};

const LocaleContext = createContext<{ locale: LocaleCode; dir: TextDirection; dict: UiDictionary; setLocale: (n: LocaleCode) => void; toggleLocale: () => void } | null>(null);

export function LocaleProvider({ children, defaultLocale = 'ar' }: { children: ReactNode; defaultLocale?: LocaleCode }) {
  const [locale, setLocaleState] = useState<LocaleCode>(() => {
    if (typeof window === 'undefined') return defaultLocale;
    try { const s = window.localStorage.getItem(LOCALE_STORAGE_KEY); return s === 'en' ? 'en' : 'ar'; } catch { return defaultLocale; }
  });
  const dir: TextDirection = locale === 'ar' ? 'rtl' : 'ltr';
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    try { window.localStorage.setItem(LOCALE_STORAGE_KEY, locale); } catch { /* ignore */ }
  }, [locale, dir]);
  const setLocale = useCallback((n: LocaleCode) => setLocaleState(n), []);
  const toggleLocale = useCallback(() => setLocaleState((p) => (p === 'ar' ? 'en' : 'ar')), []);
  const value = useMemo(() => ({ locale, dir, dict: DICTS[locale], setLocale, toggleLocale }), [locale, dir, setLocale, toggleLocale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used inside LocaleProvider.');
  return ctx;
}

export function LocaleSwitcher({ className = '' }: { className?: string }) {
  const { locale, toggleLocale } = useLocale();
  return <button type="button" onClick={toggleLocale} className={`min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold ${className}`}>{locale === 'ar' ? 'EN' : 'العربية'}</button>;
}
