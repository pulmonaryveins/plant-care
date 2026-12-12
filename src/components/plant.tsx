import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageStyle } from 'expo-image';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import type { CareTask, Plant, PlantStatus } from '@/db/types';
import { getCareProfile } from '@/services/care/careBook';
import { usePhotoUri } from '@/services/photos/usePhotoUri';
import { lip, radius, space, springs, useColors, type Colors } from '@/theme';
import { Bouncy } from './motion';
import { AppText } from './ui';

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
    <View
      accessible
      accessibilityLabel={`Status: ${m.label}`}
      style={{
        flexDirection: 'row',
        alignSelf: 'flex-start',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: space.sm + 2,
        paddingVertical: 4,
        borderRadius: radius.pill,
        backgroundColor: c[m.bg],
      }}>
      <Ionicons name={m.icon} size={14} color={c[m.fg]} />
      <AppText variant="caption" style={{ color: c[m.fg], fontWeight: '600' }}>
        {m.label}
      </AppText>
    </View>
  );
}

/** The plant's photo, or its illustration on a soft green tile. `round` makes an avatar. */
export function PlantImage({ plant, size, round = false }: { plant: Pick<Plant, 'photoFile' | 'speciesKey'>; size: number | '100%'; round?: boolean }) {
  const c = useColors();
  const photo = usePhotoUri(plant.photoFile);
  const corner = round ? radius.pill : radius.small;
  if (photo) {
    return (
      <Image
        source={{ uri: photo }}
        contentFit="cover"
        accessibilityIgnoresInvertColors
        style={{ width: size, aspectRatio: 1, borderRadius: corner, backgroundColor: c.brandSoft }}
      />
    );
  }
  return (
    <View style={{ width: size, aspectRatio: 1, borderRadius: corner, backgroundColor: c.brandSoft, padding: '10%' }}>
      <Image
        source={plantIllustration(plant.speciesKey)}
        contentFit="contain"
        accessibilityIgnoresInvertColors
        style={{ flex: 1 }}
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
      style={{
        flex: 1,
        padding: space.sm + 2,
        gap: space.sm,
        borderRadius: radius.card,
        backgroundColor: c.surface,
        borderWidth: 1.5,
        borderColor: c.border,
        borderBottomWidth: lip,
        borderBottomColor: c.edge,
      }}>
      <View>
        <PlantImage plant={plant} size="100%" />
        <View style={{ position: 'absolute', top: space.sm, left: space.sm }}>
          <StatusPill status={plant.status} />
        </View>
      </View>
      <View style={{ gap: 2, paddingHorizontal: 2 }}>
        <AppText variant="headline" numberOfLines={1}>
          {plant.nickname}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {species}
        </AppText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: 2 }}>
        <Ionicons name="water-outline" size={14} color={c.brandText} />
        <AppText variant="caption" color="textSecondary" style={{ flex: 1 }} numberOfLines={2}>
          {nextTask}
        </AppText>
        <View
          importantForAccessibility="no"
          accessibilityElementsHidden
          style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' }}>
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

/** One task as its own game-style card: plant avatar with a task badge, title, and a chunky check button that pops. */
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
      accessibilityState={{ checked: done, disabled: !onToggle }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        padding: space.md,
        borderRadius: radius.card,
        backgroundColor: c.surface,
        borderWidth: 1.5,
        borderColor: c.border,
        borderBottomWidth: lip,
        borderBottomColor: c.edge,
        opacity: done ? 0.7 : 1,
      }}>
      <View style={{ width: 52, height: 52 }}>
        {plant ? (
          <PlantImage plant={plant} size={52} round />
        ) : (
          <View style={{ width: 52, height: 52, borderRadius: radius.pill, backgroundColor: c[k.bg] }} />
        )}
        <View
          style={{
            position: 'absolute',
            right: -4,
            bottom: -4,
            width: 24,
            height: 24,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c[k.bg],
            borderWidth: 2,
            borderColor: c.surface,
          }}>
          <Ionicons name={k.icon} size={12} color={c[k.fg]} />
        </View>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="headline" style={done ? { textDecorationLine: 'line-through', color: c.textSecondary } : undefined}>
          {task.title}
        </AppText>
        {plant ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {plant.nickname}
          </AppText>
        ) : null}
      </View>
      <Animated.View
        style={[
          {
            width: 48,
            height: 44,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: done ? c.brand : c.background,
            borderBottomWidth: 3,
            borderBottomColor: done ? c.brandEdge : c.edge,
          },
          checkStyle,
        ]}>
        <Ionicons name="checkmark" size={24} color={done ? c.onBrand : c.brandText} />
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
