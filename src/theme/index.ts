import { Platform, useColorScheme, type ViewStyle } from 'react-native';

import { useAppStore } from '@/store/app';
import { PALETTE, type Colors } from './palettes';

export { PALETTE, type Colors } from './palettes';

/** Dark or light: Settings → Appearance, or the phone's setting when that is "System". */
export function useIsDark(): boolean {
  const appearance = useAppStore((s) => s.settings.appearance);
  const system = useColorScheme() === 'dark';
  return appearance === 'system' ? system : appearance === 'dark';
}

export function useColors(): Colors {
  return useIsDark() ? PALETTE.dark : PALETTE.light;
}

// Apple system font: SF Pro on iPhone and Mac, the platform font elsewhere.
export const font = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif',
  default: undefined,
});

export const type = {
  largeTitle: { fontFamily: font, fontSize: 32, fontWeight: '700', letterSpacing: -0.6 },
  title: { fontFamily: font, fontSize: 22, fontWeight: '600', letterSpacing: -0.3 },
  headline: { fontFamily: font, fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontFamily: font, fontSize: 16, fontWeight: '400' },
  caption: { fontFamily: font, fontSize: 13, fontWeight: '400' },
} as const;

export type TypeVariant = keyof typeof type;

/** Text inputs: iPhone Safari zooms the page in on focus when input text is smaller than 16px. */
export const inputText = { fontFamily: font, fontSize: 16, fontWeight: '400' } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { card: 24, small: 14, pill: 999 } as const;
export const minTouch = 44;

/**
 * Frosted glass: translucent fill, thin light edge, soft shadow, and (web) a real blur of whatever is behind.
 * `strong` is denser, for the tab bar, sheets and toasts.
 */
export function glass(c: Colors, strong = false): ViewStyle {
  return {
    backgroundColor: strong ? c.glassStrong : c.glass,
    borderWidth: 1,
    borderColor: c.glassBorder,
    boxShadow: c.shadow,
    // react-native-web passes this through (and adds the -webkit- prefix Safari needs). Native ignores it.
    ...({ backdropFilter: `blur(${strong ? 28 : 20}px) saturate(180%)` } as ViewStyle),
  };
}

/** Glow under bright brand buttons. */
export function glow(c: Colors): ViewStyle {
  return { boxShadow: `0px 8px 24px ${c.glow}` };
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

/** Room to leave at the bottom of tab pages so content scrolls clear of the floating tab bar. */
export const TAB_BAR_SPACE = 112;
