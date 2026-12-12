import { Image } from 'expo-image';
import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

import { useColors, useIsDark } from '@/theme';

/** Soft green glow (and, in dark mode, faint pixel squares) behind the glass. Drawn at screen size so it never stretches. */
function backdropSvg(w: number, h: number, dark: boolean, base: string): string {
  const glows = dark
    ? [
        ['0.1', '0', '0.75', 'rgb(46,224,122)', '0.30'],
        ['1', '0.45', '0.6', 'rgb(20,170,130)', '0.16'],
        ['0.3', '1', '0.7', 'rgb(46,224,122)', '0.10'],
      ]
    : [
        ['0.1', '0', '0.75', 'rgb(29,203,100)', '0.22'],
        ['1', '0.4', '0.6', 'rgb(120,190,255)', '0.22'],
        ['0.25', '1', '0.7', 'rgb(190,240,120)', '0.22'],
      ];
  const defs = glows
    .map(
      ([cx, cy, r, color, a], i) =>
        `<radialGradient id="g${i}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${a}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
    )
    .join('');
  // Faint "pixel" squares along the top in dark mode, like a digital garden.
  let squares = '';
  if (dark) {
    let s = 11;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26; i++) {
      const size = 10 + Math.round(rnd() * 6);
      squares += `<rect x="${Math.round(rnd() * w)}" y="${Math.round(rnd() * 220)}" width="${size}" height="${size}" fill="rgb(46,224,122)" opacity="${(0.04 + rnd() * 0.08).toFixed(2)}"/>`;
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>` +
    `<rect width="${w}" height="${h}" fill="${base}"/>` +
    glows.map((_, i) => `<rect width="${w}" height="${h}" fill="url(#g${i})"/>`).join('') +
    squares +
    `</svg>`
  );
}

export function Backdrop() {
  const c = useColors();
  const dark = useIsDark();
  const { width, height } = useWindowDimensions();
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const uri = useMemo(() => `data:image/svg+xml;utf8,${encodeURIComponent(backdropSvg(w, h, dark, c.background))}`, [w, h, dark, c.background]);
  return (
    <Image
      source={{ uri }}
      pointerEvents="none"
      accessible={false}
      contentFit="fill"
      style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }}
    />
  );
}
