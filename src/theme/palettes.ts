// Colors for the Apple-style glass look. Pure data (no React), so it can be unit tested:
// see palettes.test.ts for the contrast checks. Light and dark; Settings → Appearance picks (or follows the phone).

export interface Colors {
  /** Page base color, under the glowing backdrop. */
  background: string;
  /** Opaque card color: what glass looks like over the backdrop. Used for sheets and contrast checks. */
  surface: string;
  /** Frosted glass fill for cards, chips and buttons. */
  glass: string;
  /** Denser glass for the tab bar, sheets and toasts. */
  glassStrong: string;
  /** Thin light edge around glass. */
  glassBorder: string;
  /** Hairlines and outlines on opaque surfaces. */
  border: string;
  /** CSS box-shadow for floating glass. */
  shadow: string;
  text: string;
  textSecondary: string;
  /** Bright accent green. Text and icons on it use `onBrand` (dark), never white. */
  brand: string;
  /** Soft glow around brand buttons (CSS color). */
  glow: string;
  /** Soft brand tint: image tiles, selected rows, icon circles. */
  brandSoft: string;
  /** Brand-colored text on surface, background and brandSoft. */
  brandText: string;
  onBrand: string;
  /** Deep green panel (plant hero, result headers). */
  header: string;
  onHeader: string;
  onHeaderSecondary: string;
  ai: string;
  aiSoft: string;
  aiText: string;
  onAi: string;
  watchText: string;
  watchSoft: string;
  attentionText: string;
  attentionSoft: string;
  waterText: string;
  waterSoft: string;
}

const light: Colors = {
  background: '#EAF1EC',
  surface: '#FFFFFF',
  glass: 'rgba(255, 255, 255, 0.62)',
  glassStrong: 'rgba(255, 255, 255, 0.8)',
  glassBorder: 'rgba(255, 255, 255, 0.9)',
  border: '#DCE5DF',
  shadow: '0px 10px 30px rgba(16, 40, 26, 0.08)',
  text: '#0F1A13',
  textSecondary: '#55615A',
  brand: '#1DCB64',
  glow: 'rgba(29, 203, 100, 0.4)',
  brandSoft: '#D3F5E0',
  brandText: '#0E7A3B',
  onBrand: '#03200E',
  header: '#0E3B22',
  onHeader: '#FFFFFF',
  onHeaderSecondary: '#BFE6CD',
  ai: '#5145B8',
  aiSoft: '#EEECFB',
  aiText: '#4B3FB0',
  onAi: '#FFFFFF',
  watchText: '#7D5209',
  watchSoft: '#FBF0DC',
  attentionText: '#9E3522',
  attentionSoft: '#FBE6E1',
  waterText: '#245F99',
  waterSoft: '#DCEDFB',
};

const dark: Colors = {
  background: '#07110C',
  surface: '#16211B',
  glass: 'rgba(255, 255, 255, 0.07)',
  glassStrong: 'rgba(24, 36, 29, 0.78)',
  glassBorder: 'rgba(255, 255, 255, 0.12)',
  border: '#26342C',
  shadow: '0px 10px 30px rgba(0, 0, 0, 0.35)',
  text: '#EEF5F0',
  textSecondary: '#A3B3A9',
  brand: '#2EE07A',
  glow: 'rgba(46, 224, 122, 0.4)',
  brandSoft: '#163525',
  brandText: '#7CEBA8',
  onBrand: '#03200E',
  header: '#0F2A1C',
  onHeader: '#EEF5F0',
  onHeaderSecondary: '#A9CDB7',
  ai: '#9C92F0',
  aiSoft: '#25223F',
  aiText: '#C3BCF7',
  onAi: '#16123A',
  watchText: '#F0C77A',
  watchSoft: '#3A2D14',
  attentionText: '#F2A493',
  attentionSoft: '#3D1F19',
  waterText: '#9CCBF5',
  waterSoft: '#18304A',
};

export const PALETTE = { light, dark } as const;
