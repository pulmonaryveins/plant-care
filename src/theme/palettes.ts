// Colors for the plain, clean look: flat surfaces, hairline borders, one calm green. Pure data (no React), so it can be
// unit tested: see palettes.test.ts for the contrast checks. Light and dark; Settings → Appearance picks (or follows the phone).

export interface Colors {
  /** Page background. */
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
  /** Accent green. Text and icons on it use `onBrand`. */
  brand: string;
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
  background: '#F6F7F5',
  surface: '#FFFFFF',
  glass: '#FFFFFF',
  glassStrong: '#FFFFFF',
  glassBorder: '#E3E6E1',
  border: '#E3E6E1',
  shadow: '0px 2px 8px rgba(0, 0, 0, 0.06)',
  text: '#16191A',
  textSecondary: '#5E6662',
  brand: '#1F7A4A',
  brandSoft: '#E6F2EB',
  brandText: '#1A6B40',
  onBrand: '#FFFFFF',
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
  background: '#111312',
  surface: '#1B1E1C',
  glass: '#1B1E1C',
  glassStrong: '#1F2320',
  glassBorder: '#2C312E',
  border: '#2C312E',
  shadow: '0px 2px 8px rgba(0, 0, 0, 0.4)',
  text: '#ECEFEC',
  textSecondary: '#A2AAA5',
  brand: '#5BC28E',
  brandSoft: '#1E3328',
  brandText: '#7FD3A7',
  onBrand: '#08200F',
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
