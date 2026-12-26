import { InvoiceTheme, InvoiceThemeColors } from '../types';

export const DEFAULT_MODERN_COLORS: InvoiceThemeColors = {
  primary: '#1d4ed8',
  useDualColor: false,
  secondary: '#0d9488',
};

export interface ColorPreset {
  label: string;
  primary: string;
  secondary?: string;
}

export const MODERN_COLOR_PRESETS: ColorPreset[] = [
  { label: 'Biru', primary: '#1d4ed8' },
  { label: 'Biru + Toska', primary: '#1d4ed8', secondary: '#0d9488' },
  { label: 'Navy + Emas', primary: '#0f172a', secondary: '#d97706' },
  { label: 'Hijau + Amber', primary: '#047857', secondary: '#d97706' },
  { label: 'Ungu + Pink', primary: '#6d28d9', secondary: '#db2777' },
  { label: 'Merah + Slate', primary: '#b91c1c', secondary: '#334155' },
];

export interface InvoiceThemeOption {
  id: InvoiceTheme;
  name: string;
  subtitle: string;
  badge: string;
  preview: {
    headerBg: string;
    headerText: string;
    accent: string;
    accentSoft: string;
    tableHeaderBg: string;
    tableHeaderText: string;
    border: string;
    totalBg: string;
    totalText: string;
    dashed: boolean;
  };
}

export const INVOICE_THEMES: InvoiceThemeOption[] = [
  {
    id: 'default',
    name: 'Klasik (Default)',
    subtitle: 'Tampilan nota bawaan dengan garis putus-putus tegas & bersih.',
    badge: 'Bawaan',
    preview: {
      headerBg: '#ffffff',
      headerText: '#0f172a',
      accent: '#0f172a',
      accentSoft: '#f8fafc',
      tableHeaderBg: 'transparent',
      tableHeaderText: '#0f172a',
      border: '#0f172a',
      totalBg: 'transparent',
      totalText: '#0f172a',
      dashed: true,
    },
  },
  {
    id: 'modern',
    name: 'Modern Color',
    subtitle: 'Desain modern dengan 1 atau 2 warna pilihan yang bisa diubah sesuka hati.',
    badge: 'Kustom Warna',
    preview: {
      headerBg: '#eff6ff',
      headerText: '#1e3a8a',
      accent: '#1d4ed8',
      accentSoft: '#eff6ff',
      tableHeaderBg: '#1d4ed8',
      tableHeaderText: '#ffffff',
      border: '#dbeafe',
      totalBg: '#eff6ff',
      totalText: '#1e3a8a',
      dashed: false,
    },
  },
  {
    id: 'minimal',
    name: 'Minimalis',
    subtitle: 'Monokrom hitam-putih tipis & lega. Hemat tinta untuk cetak harian.',
    badge: 'Hemat Tinta',
    preview: {
      headerBg: '#ffffff',
      headerText: '#0f172a',
      accent: '#334155',
      accentSoft: '#f8fafc',
      tableHeaderBg: 'transparent',
      tableHeaderText: '#334155',
      border: '#cbd5e1',
      totalBg: '#f8fafc',
      totalText: '#0f172a',
      dashed: false,
    },
  },
];

export function normalizeHex(hex: string | undefined, fallback: string): string {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return fallback;
  return hex;
}

/**
 * Blend a hex color with white into a solid opaque hex string.
 * Safe for print drivers and html2canvas PDF/JPG exports.
 */
export function mixWithWhite(hex: string, amountOfWhite: number): string {
  const safe = normalizeHex(hex, '#1d4ed8');
  const r = parseInt(safe.slice(1, 3), 16);
  const g = parseInt(safe.slice(3, 5), 16);
  const b = parseInt(safe.slice(5, 7), 16);
  const nr = Math.round(r + (255 - r) * amountOfWhite);
  const ng = Math.round(g + (255 - g) * amountOfWhite);
  const nb = Math.round(b + (255 - b) * amountOfWhite);
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}`;
}

/**
 * Darken a hex color slightly for high-contrast headings on light tints.
 */
export function darkenHex(hex: string, factor = 0.35): string {
  const safe = normalizeHex(hex, '#1d4ed8');
  const r = Math.round(parseInt(safe.slice(1, 3), 16) * (1 - factor));
  const g = Math.round(parseInt(safe.slice(3, 5), 16) * (1 - factor));
  const b = Math.round(parseInt(safe.slice(5, 7), 16) * (1 - factor));
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function resolveModernPalette(colors?: InvoiceThemeColors) {
  const primary = normalizeHex(colors?.primary, DEFAULT_MODERN_COLORS.primary);
  const useDual = Boolean(colors?.useDualColor);
  const secondary = useDual
    ? normalizeHex(colors?.secondary, DEFAULT_MODERN_COLORS.secondary)
    : primary;

  return {
    primary,
    secondary,
    useDual,
    primarySoft: mixWithWhite(primary, 0.91),
    primaryBorder: mixWithWhite(primary, 0.72),
    primaryDark: darkenHex(primary, 0.32),
    secondarySoft: mixWithWhite(secondary, 0.90),
    secondaryBorder: mixWithWhite(secondary, 0.70),
    secondaryDark: darkenHex(secondary, 0.32),
    zebraBg: mixWithWhite(primary, 0.96),
  };
}

export function normalizeInvoiceTheme(id?: string): InvoiceTheme {
  if (id === 'modern' || id === 'minimal' || id === 'default') return id;
  return 'default';
}

export function getInvoiceThemeOption(id?: string): InvoiceThemeOption {
  const safeId = normalizeInvoiceTheme(id);
  return INVOICE_THEMES.find((t) => t.id === safeId) || INVOICE_THEMES[0];
}
