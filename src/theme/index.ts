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
  largeTitle: { fontFamily: font, fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.5 },
  title: { fontFamily: font, fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.3 },
  headline: { fontFamily: font, fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: -0.1 },
  body: { fontFamily: font, fontSize: 16, lineHeight: 23, fontWeight: '400' },
  caption: { fontFamily: font, fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;

export type TypeVariant = keyof typeof type;

/** Text inputs: iPhone Safari zooms the page in on focus when input text is smaller than 16px. */
export const inputText = { fontFamily: font, fontSize: 16, fontWeight: '400' } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
/** card: cards and sheets; small: tiles, buttons, images inside cards, inputs; tag: status pills. */
export const radius = { card: 14, small: 10, tag: 6, pill: 999 } as const;
export const minTouch = 44;

/**
 * Card surface: flat fill with a hairline border. `strong` adds a light shadow, for things that float
 * (tab bar, sheets, toasts). Name kept from the earlier glass look.
 */
export function glass(c: Colors, strong = false): ViewStyle {
  return {
    backgroundColor: strong ? c.glassStrong : c.glass,
    borderWidth: 1,
    borderColor: c.glassBorder,
    ...(strong ? { boxShadow: c.shadow } : null),
  };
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
export const TAB_BAR_SPACE = 84;
