import { Platform, useColorScheme, type ViewStyle } from 'react-native';

import { useAppStore } from '@/store/app';
import { getTheme, type Colors } from './palettes';

export { THEMES, DEFAULT_THEME, getTheme, isThemeName, type Colors, type ThemeInfo, type ThemeName } from './palettes';

/** Current theme colors: the user's color theme (Settings) in the phone's light or dark appearance. */
export function useColors(): Colors {
  const name = useAppStore((s) => s.settings.colorTheme);
  const dark = useColorScheme() === 'dark';
  const theme = getTheme(name);
  return dark ? theme.dark : theme.light;
}

/** True for the flat, undecorated Classic theme: no scenery, calmer motion. */
export function useIsClassic(): boolean {
  return useAppStore((s) => s.settings.colorTheme) === 'classic';
}

// Web: Nunito (rounded, friendly) is loaded by public/index.html as a variable font.
// Native keeps the system font (Expo Go can't pick weights from a variable font).
const display = Platform.select({ web: 'Nunito, system-ui, -apple-system, sans-serif', default: undefined });

export const type = {
  largeTitle: { fontFamily: display, fontSize: 32, fontWeight: '900', letterSpacing: -0.3 },
  title: { fontFamily: display, fontSize: 22, fontWeight: '800' },
  headline: { fontFamily: display, fontSize: 17, fontWeight: '800' },
  body: { fontFamily: display, fontSize: 15, fontWeight: '500' },
  caption: { fontFamily: display, fontSize: 13, fontWeight: '600' },
} as const;

export type TypeVariant = keyof typeof type;

/** Text inputs: iPhone Safari zooms the page in on focus when input text is smaller than 16px. */
export const inputText = { fontFamily: display, fontSize: 16, fontWeight: '500' } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { card: 22, small: 14, pill: 999 } as const;
export const minTouch = 44;
/** Height of the raised "lip" under game-style tiles and buttons. */
export const LIP = 4;

/** Soft drop shadow for floating things (cards, tab bar). */
export function softShadow(color = '#1F3524', strength = 1): ViewStyle {
  return { boxShadow: `0px 6px 18px ${hexAlpha(color, 0.12 * strength)}` };
}

/** `#RRGGBB` + alpha → `rgba(...)`. */
export function hexAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Shared spring settings so everything bounces the same way. */
export const springs = {
  press: { damping: 15, stiffness: 400, mass: 0.6 },
  pop: { damping: 12, stiffness: 180, mass: 0.8 },
  gentle: { damping: 18, stiffness: 120, mass: 1 },
} as const;
