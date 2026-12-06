import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, useColorScheme, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useColors, useIsClassic, type Colors } from '@/theme';

/** Rolling hills with a few flowers, drawn as an SVG in the theme's colors. */
function hillsSvg(c: Colors): string {
  const dots = [
    [40, 150, c.flower],
    [92, 168, c.flower2],
    [300, 158, c.flower],
    [352, 172, c.flower2],
    [210, 176, c.flower],
  ]
    .map(([x, y, fill]) => `<circle cx="${x}" cy="${y}" r="4" fill="${fill}"/><circle cx="${x}" cy="${y}" r="1.6" fill="#fff" fill-opacity=".8"/>`)
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" preserveAspectRatio="none">` +
    `<path d="M0 90 C 70 40, 150 50, 220 85 S 340 120, 400 70 L400 200 L0 200 Z" fill="${c.hillBack}"/>` +
    `<path d="M0 140 C 90 95, 170 110, 250 135 S 360 150, 400 120 L400 200 L0 200 Z" fill="${c.hillFront}"/>` +
    dots +
    `</svg>`
  );
}

const svgUri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

/** A fluffy cloud made of overlapping circles. */
function Cloud({ color, scale = 1 }: { color: string; scale?: number }) {
  const puff = (size: number, left: number, top: number): ViewStyle => ({
    position: 'absolute',
    width: size * scale,
    height: size * scale,
    left: left * scale,
    top: top * scale,
    borderRadius: 999,
    backgroundColor: color,
  });
  return (
    <View style={{ width: 110 * scale, height: 46 * scale }}>
      <View style={puff(40, 8, 12)} />
      <View style={puff(52, 32, 0)} />
      <View style={puff(38, 66, 10)} />
      <View style={{ ...puff(0, 10, 28), width: 92 * scale, height: 18 * scale, borderRadius: 999 }} />
    </View>
  );
}

function DriftingCloud({ color, top, from, distance, duration, scale }: {
  color: string;
  top: number;
  from: number;
  distance: number;
  duration: number;
  scale: number;
}) {
  const still = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    x.set(withRepeat(
      withSequence(
        withTiming(distance, { duration, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
    ));
  }, [still, x, distance, duration]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Animated.View style={[{ position: 'absolute', top, left: from, opacity: 0.9 }, style]}>
      <Cloud color={color} scale={scale} />
    </Animated.View>
  );
}

/** Sun (or moon in dark mode) with a slow breathing glow. */
function Sun({ c, dark }: { c: Colors; dark: boolean }) {
  const still = useReducedMotion();
  const glow = useSharedValue(1);
  useEffect(() => {
    if (still) return;
    glow.set(withRepeat(withTiming(1.15, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [still, glow]);
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: glow.get() }] }));
  return (
    <View style={{ position: 'absolute', top: 36, right: 28, width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[{ position: 'absolute', width: 96, height: 96, borderRadius: 48, backgroundColor: c.sunGlow, opacity: dark ? 0.12 : 0.45 }, halo]}
      />
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: dark ? c.sunGlow : c.sun, opacity: dark ? 0.85 : 1 }} />
    </View>
  );
}

/**
 * Illustrated background behind a page: sky gradient, sun, drifting clouds and hills.
 * Decorative only (hidden from screen readers). The Classic theme stays flat.
 */
export function SceneBackground() {
  const c = useColors();
  const classic = useIsClassic();
  const dark = useColorScheme() === 'dark';
  if (classic) return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.background }]} />;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: c.skyBottom, backgroundImage: `linear-gradient(180deg, ${c.skyTop} 0%, ${c.skyBottom} 70%)` },
      ]}>
      <Sun c={c} dark={dark} />
      <DriftingCloud color={c.cloud} top={70} from={-20} distance={60} duration={14000} scale={0.9} />
      <DriftingCloud color={c.cloud} top={150} from={210} distance={-50} duration={18000} scale={0.6} />
      <Image
        source={{ uri: svgUri(hillsSvg(c)) }}
        contentFit="fill"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 200 }}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}
