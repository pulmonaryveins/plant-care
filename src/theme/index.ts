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

// Web: the rounded system font (SF Pro Rounded in iPhone Safari) for the friendly game look;
// Outfit (loaded by public/index.html) where there is no rounded font. Native keeps the system font.
export const font = Platform.select({ web: 'ui-rounded, "SF Pro Rounded", Outfit, system-ui, -apple-system, sans-serif', default: undefined });

export const type = {
  largeTitle: { fontFamily: font, fontSize: 30, fontWeight: '800', letterSpacing: -0.3 },
  title: { fontFamily: font, fontSize: 21, fontWeight: '700', letterSpacing: -0.2 },
  headline: { fontFamily: font, fontSize: 16, fontWeight: '700' },
  body: { fontFamily: font, fontSize: 15, fontWeight: '500' },
  caption: { fontFamily: font, fontSize: 13, fontWeight: '500' },
} as const;

export type TypeVariant = keyof typeof type;

/** Text inputs: iPhone Safari zooms the page in on focus when input text is smaller than 16px. */
export const inputText = { fontFamily: font, fontSize: 16, fontWeight: '400' } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { card: 22, button: 18, small: 14, pill: 999 } as const;
/** Height of the darker bottom lip under cards and buttons; buttons sink into it when pressed. */
export const lip = 4;
export const minTouch = 44;

/** Game-style raised look: outline plus a darker bottom lip. */
export function raised(c: Colors, size: number = lip): ViewStyle {
  return { borderWidth: 1.5, borderColor: c.border, borderBottomWidth: size, borderBottomColor: c.edge };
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
