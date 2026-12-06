import { THEMES, type Colors } from './palettes';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Foreground → backgrounds it is drawn on. WCAG AA for body text: 4.5:1. */
const PAIRS: [keyof Colors, (keyof Colors)[]][] = [
  ['text', ['surface', 'background', 'skyTop', 'skyBottom', 'hillBack', 'hillFront', 'brandSoft', 'sunSoft']],
  ['textSecondary', ['surface', 'background', 'skyTop', 'skyBottom', 'hillBack', 'hillFront']],
  ['onBrand', ['brand']],
  ['onAi', ['ai']],
  ['brandText', ['brandSoft', 'surface']],
  ['aiText', ['aiSoft', 'surface']],
  ['sunText', ['sunSoft']],
  ['watchText', ['watchSoft']],
  ['attentionText', ['attentionSoft']],
];

describe.each(THEMES.flatMap((t) => [[`${t.name} light`, t.light] as const, [`${t.name} dark`, t.dark] as const]))(
  '%s palette',
  (_name, colors) => {
    it.each(PAIRS.flatMap(([fg, bgs]) => bgs.map((bg) => [fg, bg] as const)))('%s on %s is readable', (fg, bg) => {
      expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
    });
  },
);
