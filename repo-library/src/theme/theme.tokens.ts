import type { ThemeVariant } from '../types/common.types.js';

export interface ThemeMeta {
  readonly id: ThemeVariant;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly colorScheme: 'light' | 'dark';
  readonly variables: Readonly<Record<string, string>>;
}

export const THEME_ORDER: ReadonlyArray<ThemeVariant> = ['Light', 'Dark', 'BlueTheme', 'HighContrast', 'Glassmorphism'];

export const THEME_TOKENS: Readonly<Record<ThemeVariant, ThemeMeta>> = {
  Light: { id: 'Light', labelAr: 'فاتح', labelEn: 'Light', colorScheme: 'light', variables: { '--ui-bg': '#f8fafc', '--ui-surface': '#ffffff', '--ui-border': '#e2e8f0', '--ui-text': '#0f172a', '--ui-primary': '#4338ca' } },
  Dark: { id: 'Dark', labelAr: 'داكن', labelEn: 'Dark', colorScheme: 'dark', variables: { '--ui-bg': '#0b1120', '--ui-surface': '#111a2e', '--ui-border': '#22304d', '--ui-text': '#f1f5f9', '--ui-primary': '#6366f1' } },
  BlueTheme: { id: 'BlueTheme', labelAr: 'أزرق احترافي', labelEn: 'Blue', colorScheme: 'light', variables: { '--ui-bg': '#eff6ff', '--ui-surface': '#ffffff', '--ui-border': '#bfdbfe', '--ui-text': '#0c2340', '--ui-primary': '#0369a1' } },
  HighContrast: { id: 'HighContrast', labelAr: 'تباين عالٍ', labelEn: 'High Contrast', colorScheme: 'dark', variables: { '--ui-bg': '#000000', '--ui-surface': '#0a0a0a', '--ui-border': '#ffffff', '--ui-text': '#ffffff', '--ui-primary': '#facc15' } },
  Glassmorphism: { id: 'Glassmorphism', labelAr: 'زجاجي', labelEn: 'Glass', colorScheme: 'light', variables: { '--ui-bg': 'linear-gradient(135deg,#e0f2fe,#ede9fe)', '--ui-surface': 'rgba(255,255,255,0.72)', '--ui-border': 'rgba(148,163,184,0.42)', '--ui-text': '#0f172a', '--ui-primary': '#4338ca' } },
};

export function isThemeVariant(v: string | null | undefined): v is ThemeVariant {
  return Boolean(v && THEME_ORDER.includes(v as ThemeVariant));
}
