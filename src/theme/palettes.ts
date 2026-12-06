// Color themes. Pure data (no React), so it can be unit tested: see palettes.test.ts for the contrast checks.
// Every theme has a light and a dark variant; the phone's appearance setting picks between them.

import type { ColorTheme } from '@/db/types';

export type ThemeName = ColorTheme;

export interface Colors {
  /** Flat page color (behind the scene, loading states). */
  background: string;
  /** Cards, sheets, tab bar. */
  surface: string;
  /** The darker "lip" under cards and chips that makes them look raised, like game tiles. */
  surfaceLip: string;
  border: string;
  text: string;
  textSecondary: string;
  brand: string;
  brandLip: string;
  brandSoft: string;
  brandText: string;
  /** Text and icons on `brand`. */
  onBrand: string;
  ai: string;
  aiLip: string;
  aiSoft: string;
  aiText: string;
  /** Text and icons on `ai`. */
  onAi: string;
  /** Warm accent for rewards and progress (sun, stars). */
  sun: string;
  sunSoft: string;
  sunText: string;
  watchText: string;
  watchSoft: string;
  attentionText: string;
  attentionSoft: string;
  /** Background scenery. Text may sit on any of these, so they stay light (or dark in dark mode). */
  skyTop: string;
  skyBottom: string;
  sunGlow: string;
  cloud: string;
  hillBack: string;
  hillFront: string;
  flower: string;
  flower2: string;
}

export interface ThemeInfo {
  name: ThemeName;
  label: string;
  light: Colors;
  dark: Colors;
}

// Shared by most themes: the AI purple and the status colors stay the same so meaning never changes.
const aiLight = { ai: '#5B4BD1', aiLip: '#3F33A3', aiSoft: '#ECE9FF', aiText: '#4535B0', onAi: '#FFFFFF' };
const aiDark = { ai: '#9C92F0', aiLip: '#6B60C9', aiSoft: '#28264A', aiText: '#C9C3FB', onAi: '#16123A' };
const statusLight = { watchText: '#7D5209', watchSoft: '#FBEFD6', attentionText: '#9E3522', attentionSoft: '#FBE4DE' };
const statusDark = { watchText: '#F2C97C', watchSoft: '#3A2D14', attentionText: '#F5A898', attentionSoft: '#3F2019' };

const meadow: ThemeInfo = {
  name: 'meadow',
  label: 'Sunny meadow',
  light: {
    background: '#E7F5EC',
    surface: '#FFFDF5',
    surfaceLip: '#E6DEC2',
    border: '#EAE4CF',
    text: '#1F3524',
    textSecondary: '#4A5D4B',
    brand: '#2B8443',
    brandLip: '#1E6331',
    brandSoft: '#DCF1D3',
    brandText: '#20623A',
    onBrand: '#FFFFFF',
    ...aiLight,
    sun: '#FFC83D',
    sunSoft: '#FFF2CC',
    sunText: '#6E4A00',
    ...statusLight,
    skyTop: '#B5E2F5',
    skyBottom: '#E6F7EC',
    sunGlow: '#FFE9A3',
    cloud: '#FFFFFF',
    hillBack: '#CDEABD',
    hillFront: '#B8E1A3',
    flower: '#FFD34D',
    flower2: '#FF9FB2',
  },
  dark: {
    background: '#0F1D26',
    surface: '#182A30',
    surfaceLip: '#0A151A',
    border: '#26404A',
    text: '#EEF5EA',
    textSecondary: '#AFC2B4',
    brand: '#5CC777',
    brandLip: '#3A8F52',
    brandSoft: '#1D3B2A',
    brandText: '#9FE3B0',
    onBrand: '#0B2414',
    ...aiDark,
    sun: '#FFD45C',
    sunSoft: '#3A3115',
    sunText: '#FFDB8A',
    ...statusDark,
    skyTop: '#0B1730',
    skyBottom: '#1B3A45',
    sunGlow: '#FFF1C2',
    cloud: '#2A4757',
    hillBack: '#1C3B33',
    hillFront: '#163229',
    flower: '#FFD45C',
    flower2: '#C9A7FF',
  },
};

const forest: ThemeInfo = {
  name: 'forest',
  label: 'Deep forest',
  light: {
    background: '#DDEFE6',
    surface: '#FFFBEF',
    surfaceLip: '#E0D5B6',
    border: '#E7DEC4',
    text: '#1D3328',
    textSecondary: '#435649',
    brand: '#2F7A5B',
    brandLip: '#1F5840',
    brandSoft: '#D7EEE2',
    brandText: '#1F5E45',
    onBrand: '#FFFFFF',
    ...aiLight,
    sun: '#E9B44C',
    sunSoft: '#F8EBCB',
    sunText: '#6B4500',
    ...statusLight,
    skyTop: '#A6D6C6',
    skyBottom: '#D9EEE5',
    sunGlow: '#F6E3A8',
    cloud: '#F1F9F5',
    hillBack: '#BBDCC9',
    hillFront: '#A9D3BB',
    flower: '#F2C14E',
    flower2: '#E98E6B',
  },
  dark: {
    background: '#0E1A17',
    surface: '#172622',
    surfaceLip: '#09120F',
    border: '#253A33',
    text: '#EAF2EC',
    textSecondary: '#A9BDB2',
    brand: '#57B98C',
    brandLip: '#357A5A',
    brandSoft: '#1B3A2E',
    brandText: '#9EDDBF',
    onBrand: '#08201A',
    ...aiDark,
    sun: '#F0C060',
    sunSoft: '#362C14',
    sunText: '#F5D48E',
    ...statusDark,
    skyTop: '#0A1A1A',
    skyBottom: '#173430',
    sunGlow: '#F3E7C0',
    cloud: '#22403A',
    hillBack: '#173A30',
    hillFront: '#123026',
    flower: '#F0C060',
    flower2: '#E98E6B',
  },
};

const blossom: ThemeInfo = {
  name: 'blossom',
  label: 'Blossom',
  light: {
    background: '#FBEFF0',
    surface: '#FFFCFA',
    surfaceLip: '#ECD5D2',
    border: '#F1E0DD',
    text: '#3A2430',
    textSecondary: '#634E59',
    brand: '#B23A62',
    brandLip: '#86284A',
    brandSoft: '#FBE1E8',
    brandText: '#94294F',
    onBrand: '#FFFFFF',
    ...aiLight,
    sun: '#F7B267',
    sunSoft: '#FDEBD5',
    sunText: '#6E3F00',
    ...statusLight,
    skyTop: '#FFDCE5',
    skyBottom: '#FFF4EE',
    sunGlow: '#FFE3B8',
    cloud: '#FFFFFF',
    hillBack: '#D8EDCF',
    hillFront: '#C6E5B9',
    flower: '#FF8FB1',
    flower2: '#FFD166',
  },
  dark: {
    background: '#1E1420',
    surface: '#2A1D2C',
    surfaceLip: '#140C16',
    border: '#3E2C40',
    text: '#F7ECF1',
    textSecondary: '#C9B3C0',
    brand: '#F28AAE',
    brandLip: '#B85A7E',
    brandSoft: '#43233A',
    brandText: '#FFB8D0',
    onBrand: '#3A0F22',
    ...aiDark,
    sun: '#F7C07A',
    sunSoft: '#3B2A16',
    sunText: '#F9D2A0',
    ...statusDark,
    skyTop: '#1A1030',
    skyBottom: '#3A2340',
    sunGlow: '#FFE9D6',
    cloud: '#3B2B4A',
    hillBack: '#2C3A2E',
    hillFront: '#243226',
    flower: '#F28AAE',
    flower2: '#F7C07A',
  },
};

/** The original PlantCare colors, flat and calm, for people who prefer less decoration. */
const classic: ThemeInfo = {
  name: 'classic',
  label: 'Classic',
  light: {
    background: '#F6F7F2',
    surface: '#FFFFFF',
    surfaceLip: '#E4E7DD',
    border: '#E4E7DD',
    text: '#1C2A1E',
    textSecondary: '#5E6858',
    brand: '#2F7D4A',
    brandLip: '#215A35',
    brandSoft: '#E3F1E6',
    brandText: '#24603A',
    onBrand: '#FFFFFF',
    ai: '#5145B8',
    aiLip: '#3A3091',
    aiSoft: '#ECEAFB',
    aiText: '#4B3FB0',
    onAi: '#FFFFFF',
    sun: '#E2B93B',
    sunSoft: '#FAF1D6',
    sunText: '#6B4C00',
    ...statusLight,
    skyTop: '#F6F7F2',
    skyBottom: '#F6F7F2',
    sunGlow: '#F1EBD0',
    cloud: '#FFFFFF',
    hillBack: '#EDF1E7',
    hillFront: '#E6EDDE',
    flower: '#E2B93B',
    flower2: '#E8A0A0',
  },
  dark: {
    background: '#111612',
    surface: '#1B221C',
    surfaceLip: '#0A0E0B',
    border: '#2C352D',
    text: '#E8EDE6',
    textSecondary: '#A3AD9F',
    brand: '#4FA56C',
    brandLip: '#33734A',
    brandSoft: '#1F3526',
    brandText: '#8FD3A5',
    onBrand: '#0D1F12',
    ai: '#8D83EA',
    aiLip: '#5F56B8',
    aiSoft: '#25223F',
    aiText: '#B9B2F5',
    onAi: '#15112E',
    sun: '#E2B93B',
    sunSoft: '#352C12',
    sunText: '#F0D584',
    ...statusDark,
    skyTop: '#111612',
    skyBottom: '#111612',
    sunGlow: '#3A3A2A',
    cloud: '#1B221C',
    hillBack: '#171E18',
    hillFront: '#1A221B',
    flower: '#E2B93B',
    flower2: '#C98989',
  },
};

export const THEMES: ThemeInfo[] = [meadow, forest, blossom, classic];
export const DEFAULT_THEME: ThemeName = 'meadow';

export function getTheme(name: string | null | undefined): ThemeInfo {
  return THEMES.find((t) => t.name === name) ?? meadow;
}

export const isThemeName = (v: unknown): v is ThemeName => THEMES.some((t) => t.name === v);
