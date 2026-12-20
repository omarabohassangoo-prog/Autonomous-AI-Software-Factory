import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ThemeVariant } from '../types/common.types.js';
import { THEME_ORDER, THEME_TOKENS, isThemeVariant } from './theme.tokens.js';

export const THEME_STORAGE_KEY = 'factory_ui_theme_v1';
interface ThemeContextValue { readonly theme: ThemeVariant; readonly colorScheme: 'light' | 'dark'; readonly setTheme: (next: ThemeVariant) => void; }
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children, defaultTheme = 'Light' }: { children: ReactNode; defaultTheme?: ThemeVariant }) {
  const [theme, setThemeState] = useState<ThemeVariant>(() => {
    if (typeof window === 'undefined') return defaultTheme;
    try { const s = window.localStorage.getItem(THEME_STORAGE_KEY); return isThemeVariant(s) ? s : defaultTheme; } catch { return defaultTheme; }
  });
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.theme = theme;
    for (const [k, v] of Object.entries(THEME_TOKENS[theme].variables)) document.documentElement.style.setProperty(k, v);
    try { window.localStorage.setItem(THEME_STORAGE_KEY, theme); } catch { /* ignore */ }
  }, [theme]);
  const setTheme = useCallback((next: ThemeVariant) => setThemeState(next), []);
  const value = useMemo(() => ({ theme, colorScheme: THEME_TOKENS[theme].colorScheme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider.');
  return ctx;
}

export function ThemeSwitcher({ locale = 'ar', className = '' }: { locale?: 'ar' | 'en'; className?: string }) {
  const { theme, setTheme } = useTheme();
  return (
    <select aria-label={locale === 'ar' ? 'اختيار النمط' : 'Select theme'} value={theme} onChange={(e) => setTheme(e.target.value as ThemeVariant)} className={`min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs ${className}`}>
      {THEME_ORDER.map((id) => <option key={id} value={id}>{locale === 'ar' ? THEME_TOKENS[id].labelAr : THEME_TOKENS[id].labelEn}</option>)}
    </select>
  );
}
