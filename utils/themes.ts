import { AppTheme } from '../types';

export interface ThemeOption {
  id: AppTheme;
  name: string;
  subtitle: string;
  badge: string;
  swatches: {
    bg: string;
    sidebar: string;
    sidebarBorder: string;
    sidebarText: string;
    sidebarActive: string;
    card: string;
    cardBorder: string;
    primary: string;
    primarySoft: string;
    textMain: string;
    textMuted: string;
  };
}

export const APP_THEMES: ThemeOption[] = [
  {
    id: 'default',
    name: 'Default',
    subtitle: 'Tampilan biru modern bawaan KasirPro yang bersih dan ringan.',
    badge: 'Bawaan',
    swatches: {
      bg: '#f8fafc',
      sidebar: '#ffffff',
      sidebarBorder: '#e2e8f0',
      sidebarText: '#64748b',
      sidebarActive: '#eff6ff',
      card: '#ffffff',
      cardBorder: '#e2e8f0',
      primary: '#2563eb',
      primarySoft: '#dbeafe',
      textMain: '#0f172a',
      textMuted: '#94a3b8',
    },
  },
  {
    id: 'classic',
    name: 'Kasir Biasa',
    subtitle: 'Simpel, tenang, dan nyaman dipakai di toko atau warung harian.',
    badge: 'Toko / Ritel',
    swatches: {
      bg: '#f6f5f0',
      sidebar: '#ffffff',
      sidebarBorder: '#e7e5dc',
      sidebarText: '#57534e',
      sidebarActive: '#ecfdf5',
      card: '#ffffff',
      cardBorder: '#e7e5dc',
      primary: '#059669',
      primarySoft: '#d1fae5',
      textMain: '#1c1917',
      textMuted: '#a8a29e',
    },
  },
  {
    id: 'professional',
    name: 'Profesional',
    subtitle: 'Sidebar navy gelap & aksen korporat yang rapi dan berwibawa.',
    badge: 'Bisnis / Kantor',
    swatches: {
      bg: '#f1f5f9',
      sidebar: '#0f172a',
      sidebarBorder: '#1e293b',
      sidebarText: '#94a3b8',
      sidebarActive: '#1e293b',
      card: '#ffffff',
      cardBorder: '#e2e8f0',
      primary: '#1d4ed8',
      primarySoft: '#e0e7ff',
      textMain: '#0f172a',
      textMuted: '#64748b',
    },
  },
  {
    id: 'dark',
    name: 'Mode Gelap',
    subtitle: 'Nyaman di mata saat malam atau ruangan redup. Nota tetap putih.',
    badge: 'Malam',
    swatches: {
      bg: '#0b1120',
      sidebar: '#0f172a',
      sidebarBorder: '#1e293b',
      sidebarText: '#94a3b8',
      sidebarActive: '#1e293b',
      card: '#111827',
      cardBorder: '#1f2937',
      primary: '#3b82f6',
      primarySoft: '#1e3a8a',
      textMain: '#f1f5f9',
      textMuted: '#64748b',
    },
  },
  {
    id: 'ocean',
    name: 'Segar (Toska)',
    subtitle: 'Nuansa hijau toska sejuk, cocok untuk apotek, klinik, & kafe.',
    badge: 'Kafe / Apotek',
    swatches: {
      bg: '#f0fdfa',
      sidebar: '#ffffff',
      sidebarBorder: '#ccfbf1',
      sidebarText: '#475569',
      sidebarActive: '#ccfbf1',
      card: '#ffffff',
      cardBorder: '#d1fae5',
      primary: '#0d9488',
      primarySoft: '#ccfbf1',
      textMain: '#0f172a',
      textMuted: '#64748b',
    },
  },
  {
    id: 'warm',
    name: 'Hangat (Amber)',
    subtitle: 'Nuansa krem hangat & amber ramah, pas untuk F&B, bakery, & butik.',
    badge: 'F&B / Butik',
    swatches: {
      bg: '#faf8f3',
      sidebar: '#ffffff',
      sidebarBorder: '#f0e6d2',
      sidebarText: '#57534e',
      sidebarActive: '#fef3c7',
      card: '#ffffff',
      cardBorder: '#f0e6d2',
      primary: '#d97706',
      primarySoft: '#fef3c7',
      textMain: '#292524',
      textMuted: '#a8a29e',
    },
  },
];
