import { Platform, useColorScheme, type ViewStyle } from 'react-native';

import { useAppStore } from '@/store/app';
import { getTheme, type Colors } from './palettes';

export { THEMES, DEFAULT_THEME, getTheme, type Colors, type ThemeInfo, type ThemeName } from './palettes';

/** Current theme colors: the user's color theme (Settings) in the phone's light or dark appearance. */
export function useColors(): Colors {
  const name = useAppStore((s) => s.settings.colorTheme);
  const dark = useColorScheme() === 'dark';
  const theme = getTheme(name);
  return dark ? theme.dark : theme.light;
}

// Web: Outfit (clean geometric sans) is loaded by public/index.html as a variable font.
// Native keeps the system font (Expo Go can't pick weights from a variable font).
const font = Platform.select({ web: 'Outfit, system-ui, -apple-system, sans-serif', default: undefined });

export const type = {
  largeTitle: { fontFamily: font, fontSize: 30, fontWeight: '700', letterSpacing: -0.4 },
  title: { fontFamily: font, fontSize: 21, fontWeight: '600', letterSpacing: -0.2 },
  headline: { fontFamily: font, fontSize: 16, fontWeight: '600' },
  body: { fontFamily: font, fontSize: 15, fontWeight: '400' },
  caption: { fontFamily: font, fontSize: 13, fontWeight: '400' },
} as const;

export type TypeVariant = keyof typeof type;

/** Text inputs: iPhone Safari zooms the page in on focus when input text is smaller than 16px. */
export const inputText = { fontFamily: font, fontSize: 16, fontWeight: '400' } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { card: 20, small: 14, pill: 999 } as const;
export const minTouch = 44;

/** Soft, wide drop shadow for cards and floating bars. */
export function softShadow(strength = 1): ViewStyle {
  return { boxShadow: `0px 8px 24px rgba(16, 36, 24, ${0.07 * strength})` };
}

/** `#RRGGBB` + alpha → `rgba(...)`. */
export function hexAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Shared spring settings so motion feels the same everywhere. */
export const springs = {
  press: { damping: 18, stiffness: 420, mass: 0.6 },
  gentle: { damping: 22, stiffness: 160, mass: 1 },
} as const;
