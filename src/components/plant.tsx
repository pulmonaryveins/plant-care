import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageStyle } from 'expo-image';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import type { CareTask, Plant, PlantStatus } from '@/db/types';
import { getCareProfile } from '@/services/care/careBook';
import { usePhotoUri } from '@/services/photos/usePhotoUri';
import { glass, hexAlpha, radius, space, springs, useColors, type Colors } from '@/theme';
import { Bouncy } from './motion';
import { AppText, Pill } from './ui';

const ILLUSTRATIONS: Record<string, number> = {
  orchid: require('@/assets/plants/orchid.svg'),
  basil: require('@/assets/plants/basil.svg'),
  pothos: require('@/assets/plants/pothos.svg'),
  'snake-plant': require('@/assets/plants/snake-plant.svg'),
  monstera: require('@/assets/plants/monstera.svg'),
  'aloe-vera': require('@/assets/plants/aloe-vera.svg'),
  'peace-lily': require('@/assets/plants/peace-lily.svg'),
  'boston-fern': require('@/assets/plants/boston-fern.svg'),
};
const GENERIC = require('@/assets/plants/generic.svg');

/** Bundled illustration for a species (generic pot plant when there is none). */
export const plantIllustration = (speciesKey: string): number => ILLUSTRATIONS[speciesKey] ?? GENERIC;

export const STATUS_META: Record<
  PlantStatus,
  { label: string; icon: keyof typeof Ionicons.glyphMap; fg: keyof Colors; bg: keyof Colors }
> = {
  healthy: { label: 'Healthy', icon: 'checkmark-circle-outline', fg: 'brandText', bg: 'brandSoft' },
  watch: { label: 'Keep an eye', icon: 'eye-outline', fg: 'watchText', bg: 'watchSoft' },
  attention: { label: 'Needs attention', icon: 'alert-circle-outline', fg: 'attentionText', bg: 'attentionSoft' },
};

/** Icon + text, so status never relies on color alone. */
export function StatusPill({ status }: { status: PlantStatus }) {
  const c = useColors();
  const m = STATUS_META[status];
  return (
    <View accessible accessibilityLabel={`Status: ${m.label}`}>
      <Pill icon={m.icon} text={m.label} fg={c[m.fg]} bg={c[m.bg]} />
    </View>
  );
}

/** The plant's photo, or its illustration on a soft green tile. `round` makes an avatar. */
export function PlantImage({ plant, size, round = false }: { plant: Pick<Plant, 'photoFile' | 'speciesKey'>; size: number | '100%'; round?: boolean }) {
  const c = useColors();
  const photo = usePhotoUri(plant.photoFile);
  const corner = round ? radius.pill : 18;
  const tile = hexAlpha(c.brandSoft, 0.7);
  if (photo) {
    return (
      <Image
        source={{ uri: photo }}
        contentFit="cover"
        accessibilityIgnoresInvertColors
        style={{ width: size, aspectRatio: 1, borderRadius: corner, backgroundColor: tile }}
      />
    );
  }
  // Numeric padding: on web a percentage is measured against the parent's width, not this tile's.
  const pad = typeof size === 'number' ? Math.round(size * 0.12) : 0;
  return (
    <View style={{ width: size, aspectRatio: 1, borderRadius: corner, backgroundColor: tile, padding: pad }}>
      <Image
        source={plantIllustration(plant.speciesKey)}
        contentFit="contain"
        accessibilityIgnoresInvertColors
        style={typeof size === 'number' ? { width: '100%', height: '100%' } : { position: 'absolute', top: '10%', left: '10%', right: '10%', bottom: '10%' }}
      />
    </View>
  );
}

export function PlantCard({ plant, nextTask, onPress }: { plant: Plant; nextTask: string; onPress: () => void }) {
  const c = useColors();
  const species = getCareProfile(plant.speciesKey).commonName;
  return (
    <Bouncy
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${plant.nickname}, ${species}, ${STATUS_META[plant.status].label}. ${nextTask}`}
      accessibilityHint="Opens plant details"
      style={[glass(c), { flex: 1, padding: space.sm + 2, gap: space.sm, borderRadius: radius.card }]}>
      <PlantImage plant={plant} size="100%" />
      <View style={{ gap: 4, paddingHorizontal: 4 }}>
        <AppText variant="headline" numberOfLines={1}>
          {plant.nickname}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {species}
        </AppText>
        <StatusPill status={plant.status} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: 4 }}>
        <Ionicons name="water-outline" size={14} color={c.waterText} />
        <AppText variant="caption" color="textSecondary" style={{ flex: 1 }} numberOfLines={2}>
          {nextTask}
        </AppText>
        <View
          aria-hidden
          style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="arrow-forward" size={16} color={c.onBrand} />
        </View>
      </View>
    </Bouncy>
  );
}

const KIND_META: Record<CareTask['kind'], { icon: keyof typeof Ionicons.glyphMap; fg: keyof Colors; bg: keyof Colors }> = {
  water: { icon: 'water', fg: 'waterText', bg: 'waterSoft' },
  plan_step: { icon: 'clipboard', fg: 'aiText', bg: 'aiSoft' },
  feed: { icon: 'nutrition', fg: 'watchText', bg: 'watchSoft' },
  rotate: { icon: 'sync', fg: 'brandText', bg: 'brandSoft' },
};

/** One task as a glass row: plant avatar with a task badge, title, and a round check that pops when ticked. */
export function TaskRow({ task, plant, onToggle }: { task: CareTask; plant?: Plant; onToggle?: () => void }) {
  const c = useColors();
  const still = useReducedMotion();
  const done = task.doneAt !== null;
  const k = KIND_META[task.kind];
  const pop = useSharedValue(1);
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));

  const press = () => {
    if (!onToggle) return;
    if (!done && !still) pop.set(withSequence(withTiming(1.2, { duration: 110 }), withSpring(1, springs.press)));
    onToggle();
  };

  return (
    <Bouncy
      onPress={press}
      disabled={!onToggle}
      accessibilityRole="checkbox"
      accessibilityLabel={`${task.title}, ${plant?.nickname ?? ''}`}
      aria-checked={done}
      aria-disabled={!onToggle}
      style={[glass(c), { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: 20 }]}>
      <View style={{ width: 48, height: 48 }}>
        {plant ? <PlantImage plant={plant} size={48} round /> : <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c[k.bg] }} />}
        <View
          style={{
            position: 'absolute',
            right: -4,
            bottom: -4,
            width: 22,
            height: 22,
            borderRadius: 11,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c[k.bg],
            borderWidth: 2,
            borderColor: c.surface,
          }}>
          <Ionicons name={k.icon} size={11} color={c[k.fg]} />
        </View>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="headline" style={done ? { textDecorationLine: 'line-through', color: c.textSecondary } : undefined}>
          {task.title}
        </AppText>
        {plant ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {/* "Water Sid" already names the plant; then show what it is instead. */}
            {task.title.includes(plant.nickname) ? getCareProfile(plant.speciesKey).commonName : plant.nickname}
          </AppText>
        ) : null}
      </View>
      <Animated.View
        style={[
          {
            width: 34,
            height: 34,
            borderRadius: 17,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: done ? c.brand : 'transparent',
            borderWidth: 2,
            borderColor: done ? c.brand : hexAlpha(c.textSecondary, 0.5),
          },
          checkStyle,
        ]}>
        {done ? <Ionicons name="checkmark" size={20} color={c.onBrand} /> : null}
      </Animated.View>
    </Bouncy>
  );
}

/** A stored photo by file name (resolves async on web). Shows a soft placeholder while loading. */
export function PhotoView({ name, style, label }: { name: string; style: ImageStyle; label?: string }) {
  const c = useColors();
  const uri = usePhotoUri(name);
  return (
    <Image
      source={uri ? { uri } : undefined}
      style={[{ backgroundColor: c.brandSoft }, style]}
      contentFit="cover"
      accessibilityLabel={label}
      accessibilityIgnoresInvertColors
    />
  );
}
