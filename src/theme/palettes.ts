// Color themes. Pure data (no React), so it can be unit tested: see palettes.test.ts for the contrast checks.
// Every theme has a light and a dark variant; the phone's appearance setting picks between them.

import type { ColorTheme } from '@/db/types';

export type ThemeName = ColorTheme;

export interface Colors {
  /** Page background. */
  background: string;
  /** Cards, sheets, the tab bar. */
  surface: string;
  /** Hairlines and outlines. */
  border: string;
  text: string;
  textSecondary: string;
  brand: string;
  /** Soft brand tint: image tiles, selected rows, icon circles. */
  brandSoft: string;
  /** Brand-colored text on surface, background and brandSoft. */
  brandText: string;
  /** Text and icons on `brand`. */
  onBrand: string;
  /** Big colored header (Today, plant hero). */
  header: string;
  onHeader: string;
  onHeaderSecondary: string;
  ai: string;
  aiSoft: string;
  aiText: string;
  /** Text and icons on `ai`. */
  onAi: string;
  watchText: string;
  watchSoft: string;
  attentionText: string;
  attentionSoft: string;
}

export interface ThemeInfo {
  name: ThemeName;
  label: string;
  light: Colors;
  dark: Colors;
}

// The AI purple and the status colors are the same in every theme so their meaning never changes.
const aiLight = { ai: '#5145B8', aiSoft: '#EEECFB', aiText: '#4B3FB0', onAi: '#FFFFFF' };
const aiDark = { ai: '#9C92F0', aiSoft: '#25223F', aiText: '#C3BCF7', onAi: '#16123A' };
const statusLight = { watchText: '#7D5209', watchSoft: '#FBF0DC', attentionText: '#9E3522', attentionSoft: '#FBE6E1' };
const statusDark = { watchText: '#F0C77A', watchSoft: '#3A2D14', attentionText: '#F2A493', attentionSoft: '#3D1F19' };

const forest: ThemeInfo = {
  name: 'forest',
  label: 'Forest',
  light: {
    background: '#F1F4F0',
    surface: '#FFFFFF',
    border: '#E3E8E1',
    text: '#14231A',
    textSecondary: '#5A695E',
    brand: '#0E5A34',
    brandSoft: '#E3EFE6',
    brandText: '#0E5A34',
    onBrand: '#FFFFFF',
    header: '#0E5A34',
    onHeader: '#FFFFFF',
    onHeaderSecondary: '#CFE4D7',
    ...aiLight,
    ...statusLight,
  },
  dark: {
    background: '#0E1411',
    surface: '#18211C',
    border: '#26322B',
    text: '#E8EFEA',
    textSecondary: '#A0B1A6',
    brand: '#4CB87A',
    brandSoft: '#1B3125',
    brandText: '#8ED6AC',
    onBrand: '#06210F',
    header: '#123A26',
    onHeader: '#ECF6EF',
    onHeaderSecondary: '#AECFBB',
    ...aiDark,
    ...statusDark,
  },
};

const sage: ThemeInfo = {
  name: 'sage',
  label: 'Sage',
  light: {
    background: '#E8EEDC',
    surface: '#F8FAF3',
    border: '#D9E2C8',
    text: '#1C2914',
    textSecondary: '#52604A',
    brand: '#2E5C1D',
    brandSoft: '#DAE6C5',
    brandText: '#2E5C1D',
    onBrand: '#FFFFFF',
    header: '#2E5C1D',
    onHeader: '#FFFFFF',
    onHeaderSecondary: '#D5E5C4',
    ...aiLight,
    ...statusLight,
  },
  dark: {
    background: '#121610',
    surface: '#1C2219',
    border: '#2C3527',
    text: '#EAF0E2',
    textSecondary: '#A9B79E',
    brand: '#86C062',
    brandSoft: '#26331E',
    brandText: '#B4DD98',
    onBrand: '#132308',
    header: '#25391A',
    onHeader: '#EEF5E6',
    onHeaderSecondary: '#B9CFA8',
    ...aiDark,
    ...statusDark,
  },
};

const mint: ThemeInfo = {
  name: 'mint',
  label: 'Fresh mint',
  light: {
    background: '#EDF4EE',
    surface: '#FFFFFF',
    border: '#DFEADF',
    text: '#13241A',
    textSecondary: '#53655A',
    // Bright leaf green with dark text on it (white on this green would be too faint).
    brand: '#6CC04A',
    brandSoft: '#E1F2D8',
    brandText: '#2B6B1B',
    onBrand: '#0C2414',
    header: '#6CC04A',
    onHeader: '#0C2414',
    onHeaderSecondary: '#1E3F15',
    ...aiLight,
    ...statusLight,
  },
  dark: {
    background: '#0F1512',
    surface: '#18211B',
    border: '#26332A',
    text: '#E7F0E9',
    textSecondary: '#9FB2A4',
    brand: '#7ED35C',
    brandSoft: '#1D3420',
    brandText: '#A6E58A',
    onBrand: '#0C2414',
    header: '#1E3A22',
    onHeader: '#EAF7E4',
    onHeaderSecondary: '#AED19F',
    ...aiDark,
    ...statusDark,
  },
};

/** The original PlantCare colors. */
const classic: ThemeInfo = {
  name: 'classic',
  label: 'Classic',
  light: {
    background: '#F6F7F2',
    surface: '#FFFFFF',
    border: '#E4E7DD',
    text: '#1C2A1E',
    textSecondary: '#5E6858',
    brand: '#2F7D4A',
    brandSoft: '#E3F1E6',
    brandText: '#24603A',
    onBrand: '#FFFFFF',
    header: '#24603A',
    onHeader: '#FFFFFF',
    onHeaderSecondary: '#DDEFE2',
    ...aiLight,
    ...statusLight,
  },
  dark: {
    background: '#111612',
    surface: '#1B221C',
    border: '#2C352D',
    text: '#E8EDE6',
    textSecondary: '#A3AD9F',
    brand: '#4FA56C',
    brandSoft: '#1F3526',
    brandText: '#8FD3A5',
    onBrand: '#0D1F12',
    header: '#1D3624',
    onHeader: '#E8EDE6',
    onHeaderSecondary: '#A9C9B2',
    ...aiDark,
    ...statusDark,
  },
};

export const THEMES: ThemeInfo[] = [forest, sage, mint, classic];
export const DEFAULT_THEME: ThemeName = 'forest';

export function getTheme(name: string | null | undefined): ThemeInfo {
  return THEMES.find((t) => t.name === name) ?? forest;
}
