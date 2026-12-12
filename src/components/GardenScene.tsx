import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Plant, PlantStatus } from '@/db/types';
import { getCareProfile } from '@/services/care/careBook';
import { dayPhase, greeting, type DayPhase } from '@/services/scene/timeOfDay';
import { radius, space, useColors, type Colors } from '@/theme';
import { STATUS_META, plantIllustration } from './plant';
import { AppText } from './ui';

const NATIVE_DRIVER = Platform.OS !== 'web';
const SCENE_HEIGHT = 260;

type Palette = {
  skyTop: string;
  skyBottom: string;
  orb: string;
  far: string;
  mid: string;
  front: string;
  trees: string;
  ink: string;
  cloud: string;
  cloudOpacity: number;
};

const PALETTES: Record<DayPhase, Palette> = {
  dawn: { skyTop: '#F4B39E', skyBottom: '#FCE7C6', orb: '#FFD27A', far: '#B7C9A3', mid: '#8EBB76', front: '#A6CF8B', trees: '#5E9958', ink: '#3A2620', cloud: '#FFFFFF', cloudOpacity: 0.85 },
  day: { skyTop: '#86CDF0', skyBottom: '#DAF2FB', orb: '#FFE07A', far: '#A8D398', mid: '#7DBE69', front: '#9ACF7E', trees: '#4C9A51', ink: '#1C3526', cloud: '#FFFFFF', cloudOpacity: 0.95 },
  dusk: { skyTop: '#6A5AA6', skyBottom: '#F3A27F', orb: '#FFB66C', far: '#7D8E82', mid: '#5E895B', front: '#7FA772', trees: '#3E6A44', ink: '#FFFFFF', cloud: '#FFE1D3', cloudOpacity: 0.7 },
  night: { skyTop: '#111938', skyBottom: '#2C3D69', orb: '#F3F0D7', far: '#2D4848', mid: '#274838', front: '#34563E', trees: '#1B392B', ink: '#FFFFFF', cloud: '#9CA9CA', cloudOpacity: 0.3 },
};

/** Deterministic pseudo-random numbers so stars and flowers do not jump between renders. */
function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** The static backdrop (sky, sun or moon, hills, trees) drawn at the exact pixel size so circles stay round. */
function backdropSvg(w: number, h: number, phase: DayPhase, page: string): string {
  const p = PALETTES[phase];
  const rnd = seeded(7);
  const orbAt = { dawn: [0.2, h - 140], day: [0.8, h - 205], dusk: [0.8, h - 135], night: [0.8, h - 200] }[phase];
  const [ox, oy] = [orbAt[0] * w, orbAt[1]];
  // Night: a crescent moon, cut out with a mask so the sky shows through.
  const orb =
    `<circle cx="${ox}" cy="${oy}" r="52" fill="${p.orb}" opacity="0.18"/>` +
    (phase === 'night'
      ? `<mask id="moon"><circle cx="${ox}" cy="${oy}" r="26" fill="#fff"/><circle cx="${ox + 11}" cy="${oy - 7}" r="22" fill="#000"/></mask>` +
        `<circle cx="${ox}" cy="${oy}" r="26" fill="${p.orb}" mask="url(#moon)"/>`
      : `<circle cx="${ox}" cy="${oy}" r="26" fill="${p.orb}"/>`);
  const stars =
    phase === 'night'
      ? Array.from({ length: 22 }, () => `<circle cx="${rnd() * w}" cy="${rnd() * (h - 120)}" r="${0.6 + rnd() * 1.3}" fill="#FFFFFF" opacity="${0.4 + rnd() * 0.6}"/>`).join('')
      : '';
  const tree = (x: number, base: number, s: number) =>
    `<rect x="${x - 3 * s}" y="${base - 16 * s}" width="${6 * s}" height="${16 * s}" rx="${2 * s}" fill="${p.trees}" opacity="0.9"/>` +
    `<circle cx="${x}" cy="${base - 26 * s}" r="${14 * s}" fill="${p.trees}"/>` +
    `<circle cx="${x - 9 * s}" cy="${base - 19 * s}" r="${10 * s}" fill="${p.trees}"/>` +
    `<circle cx="${x + 9 * s}" cy="${base - 19 * s}" r="${10 * s}" fill="${p.trees}"/>`;
  const flowers = Array.from({ length: 9 }, (_, i) => {
    const x = ((i + 0.5) / 9) * w + (rnd() - 0.5) * 20;
    const y = h - 72 + rnd() * 14;
    const color = ['#FFFFFF', '#FFC7D9', '#FFE38A'][i % 3];
    return `<circle cx="${x}" cy="${y}" r="2.4" fill="${color}" opacity="${phase === 'night' ? 0.35 : 0.9}"/>`;
  }).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.skyTop}"/><stop offset="1" stop-color="${p.skyBottom}"/></linearGradient>` +
    `<linearGradient id="front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.front}"/><stop offset="1" stop-color="${page}"/></linearGradient></defs>` +
    `<rect width="${w}" height="${h}" fill="url(#sky)"/>` +
    orb +
    stars +
    `<path d="M0 ${h - 112} C ${w * 0.25} ${h - 168} ${w * 0.45} ${h - 118} ${w * 0.62} ${h - 136} S ${w * 0.9} ${h - 172} ${w} ${h - 126} V ${h} H 0 Z" fill="${p.far}"/>` +
    tree(w * 0.06, h - 104, 1.1) +
    tree(w * 0.16, h - 98, 0.8) +
    tree(w * 0.92, h - 110, 1.2) +
    `<path d="M0 ${h - 78} C ${w * 0.3} ${h - 112} ${w * 0.7} ${h - 62} ${w} ${h - 94} V ${h} H 0 Z" fill="${p.mid}"/>` +
    flowers +
    `<path d="M0 ${h - 50} C ${w * 0.35} ${h - 64} ${w * 0.65} ${h - 40} ${w} ${h - 56} V ${h} H 0 Z" fill="url(#front)"/>` +
    `</svg>`
  );
}

/** 0 → 1 → 0 forever, eased. Stays at 0.5 when motion is reduced. */
function usePingPong(duration: number, enabled: boolean): Animated.Value {
  const [v] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    if (!enabled) {
      v.setValue(0.5);
      return;
    }
    v.setValue(0);
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, easing: ease, useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(v, { toValue: 0, duration, easing: ease, useNativeDriver: NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, duration, enabled]);
  return v;
}

function Cloud({ top, left, scale, duration, palette, motion }: { top: number; left: number; scale: number; duration: number; palette: Palette; motion: boolean }) {
  const t = usePingPong(duration, motion);
  const x = t.interpolate({ inputRange: [0, 1], outputRange: [-24, 24] });
  const puff = (l: number, tp: number, s: number) => (
    <View style={{ position: 'absolute', left: l, top: tp, width: s, height: s, borderRadius: s / 2, backgroundColor: palette.cloud }} />
  );
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', top, left, width: 96, height: 40, opacity: palette.cloudOpacity, transform: [{ translateX: x }, { scale }] }}>
      {puff(0, 16, 24)}
      {puff(18, 4, 36)}
      {puff(44, 10, 30)}
      {puff(64, 18, 22)}
      <View style={{ position: 'absolute', left: 10, right: 12, top: 26, height: 14, borderRadius: 7, backgroundColor: palette.cloud }} />
    </Animated.View>
  );
}

/** Day: little sparkles. Night: fireflies. */
function Twinkle({ top, left, duration, night, motion }: { top: number; left: number; duration: number; night: boolean; motion: boolean }) {
  const t = usePingPong(duration, motion);
  const opacity = t.interpolate({ inputRange: [0, 1], outputRange: [0.15, 1] });
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [4, -4] });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top, left, opacity, transform: [{ translateY: y }] }}>
      {night ? (
        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#F8EE8A' }} />
      ) : (
        <Ionicons name="sparkles" size={14} color="#FFFFFF" />
      )}
    </Animated.View>
  );
}

const MOUTH_COLOR = '#5A2E1A';

/** Tiny face on the pot so the plant's mood reads at a glance (status is also in the label and badge). */
function Face({ size, status }: { size: number; status: PlantStatus }) {
  const eye = Math.max(3, size * 0.04);
  const cx = size / 2;
  const eyeY = size * 0.78;
  const mouthW = size * 0.11;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: size, height: size }}>
      {[-1, 1].map((side) => (
        <View
          key={side}
          style={{ position: 'absolute', top: eyeY, left: cx + side * size * 0.075 - eye / 2, width: eye, height: status === 'healthy' ? eye : eye * 1.3, borderRadius: eye, backgroundColor: MOUTH_COLOR }}
        />
      ))}
      {status === 'healthy'
        ? [-1, 1].map((side) => (
            <View
              key={`cheek${side}`}
              style={{ position: 'absolute', top: eyeY + eye * 1.2, left: cx + side * size * 0.14 - eye, width: eye * 2, height: eye * 1.2, borderRadius: eye, backgroundColor: '#FF9DB0', opacity: 0.6 }}
            />
          ))
        : null}
      <View
        style={
          status === 'healthy'
            ? { position: 'absolute', top: eyeY + eye * 1.1, left: cx - mouthW / 2, width: mouthW, height: mouthW / 2, borderBottomLeftRadius: mouthW, borderBottomRightRadius: mouthW, borderWidth: 2, borderTopWidth: 0, borderColor: MOUTH_COLOR }
            : status === 'watch'
              ? { position: 'absolute', top: eyeY + eye * 2, left: cx - mouthW / 3, width: (mouthW * 2) / 3, height: 2, borderRadius: 1, backgroundColor: MOUTH_COLOR }
              : { position: 'absolute', top: eyeY + eye * 1.6, left: cx - eye, width: eye * 2, height: eye * 2, borderRadius: eye, borderWidth: 2, borderColor: MOUTH_COLOR }
        }
      />
    </View>
  );
}

function ScenePlant({ plant, size, motion, c, onPress }: { plant: Plant; size: number; motion: boolean; c: Colors; onPress: () => void }) {
  const t = usePingPong(2200 + (plant.id % 5) * 350, motion);
  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['-2.5deg', '2.5deg'] });
  const meta = STATUS_META[plant.status];
  const species = getCareProfile(plant.speciesKey).commonName;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${plant.nickname}, ${species}, ${meta.label}`}
      accessibilityHint="Opens plant details"
      style={({ pressed }) => ({ alignItems: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Animated.View style={{ width: size, height: size, transformOrigin: 'bottom', transform: [{ rotate }] }}>
        <Image source={plantIllustration(plant.speciesKey)} style={{ width: size, height: size }} contentFit="contain" accessibilityIgnoresInvertColors />
        <Face size={size} status={plant.status} />
      </Animated.View>
      {plant.status !== 'healthy' ? (
        <View
          style={{
            position: 'absolute',
            top: size * 0.05,
            right: size * 0.08,
            width: 26,
            height: 26,
            borderRadius: 13,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c[meta.bg],
            borderWidth: 2,
            borderColor: c.surface,
          }}>
          <Ionicons name={meta.icon} size={15} color={c[meta.fg]} />
        </View>
      ) : null}
      <View
        style={{
          marginTop: -6,
          maxWidth: size + 24,
          paddingHorizontal: space.sm,
          paddingVertical: 2,
          borderRadius: radius.pill,
          backgroundColor: c.surface,
          borderBottomWidth: 2,
          borderBottomColor: c.edge,
        }}>
        <AppText variant="caption" numberOfLines={1} style={{ fontWeight: '700', fontSize: 12 }}>
          {plant.nickname}
        </AppText>
      </View>
    </Pressable>
  );
}

// Up to five plants stand on the hill: front-centre first, then sides, then the back corners.
const SLOTS = [
  { x: 0.5, size: 100, bottom: 14 },
  { x: 0.25, size: 82, bottom: 28 },
  { x: 0.75, size: 82, bottom: 28 },
  { x: 0.09, size: 64, bottom: 44 },
  { x: 0.91, size: 64, bottom: 44 },
];
const SEVERITY: Record<PlantStatus, number> = { attention: 0, watch: 1, healthy: 2 };

/** Living header: the user's plants in a garden whose sky follows the real time of day. */
export function GardenScene({ plants, onOpenPlant, now = new Date() }: { plants: Plant[]; onOpenPlant: (p: Plant) => void; now?: Date }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [width, setWidth] = useState(windowWidth);
  const motion = !useReducedMotion();
  const phase = dayPhase(now);
  const palette = PALETTES[phase];
  const height = insets.top + SCENE_HEIGHT;
  const uri = useMemo(
    () => `data:image/svg+xml;utf8,${encodeURIComponent(backdropSvg(Math.round(width), height, phase, c.background))}`,
    [width, height, phase, c.background],
  );
  // Plants that need help get the front spots.
  const shown = [...plants].sort((a, b) => SEVERITY[a.status] - SEVERITY[b.status]).slice(0, SLOTS.length);
  const night = phase === 'night';
  const dateLabel = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height, overflow: 'hidden', backgroundColor: palette.skyBottom }}>
      <Image source={{ uri }} style={{ position: 'absolute', left: 0, top: 0, width, height }} contentFit="fill" accessible={false} />
      <Cloud top={insets.top + 64} left={width * 0.38} scale={1} duration={9000} palette={palette} motion={motion} />
      <Cloud top={insets.top + 104} left={width * 0.05} scale={0.7} duration={12000} palette={palette} motion={motion} />
      <Twinkle top={height - 150} left={width * 0.36} duration={1700} night={night} motion={motion} />
      <Twinkle top={height - 128} left={width * 0.66} duration={2300} night={night} motion={motion} />
      <Twinkle top={height - 170} left={width * 0.55} duration={2900} night={night} motion={motion} />

      <View style={{ position: 'absolute', top: insets.top + space.lg, left: space.lg, right: space.lg, gap: 2 }}>
        <AppText variant="caption" style={{ color: palette.ink, fontWeight: '700', opacity: 0.85 }}>
          {dateLabel}
        </AppText>
        <AppText variant="largeTitle" accessibilityRole="header" style={{ color: palette.ink }}>
          {greeting(now)}
        </AppText>
      </View>

      {/* Back slots render first so front plants overlap them. */}
      {shown
        .map((p, i) => ({ p, slot: SLOTS[i], i }))
        .reverse()
        .map(({ p, slot }) => (
          <View key={p.id} style={{ position: 'absolute', bottom: slot.bottom, left: width * slot.x - (slot.size + 24) / 2, width: slot.size + 24, alignItems: 'center' }}>
            <ScenePlant plant={p} size={slot.size} motion={motion} c={c} onPress={() => onOpenPlant(p)} />
          </View>
        ))}
    </View>
  );
}
