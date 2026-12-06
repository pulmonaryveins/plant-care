import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageStyle } from 'expo-image';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import type { CareTask, Plant, PlantStatus } from '@/db/types';
import { getCareProfile } from '@/services/care/careBook';
import { usePhotoUri } from '@/services/photos/usePhotoUri';
import { hexAlpha, LIP, radius, softShadow, space, springs, useColors, type Colors } from '@/theme';
import { Bouncy, LeafBurst, useBurstTrigger } from './motion';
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
        borderWidth: 1.5,
        borderColor: hexAlpha(c[m.fg], 0.25),
      }}>
      <Ionicons name={m.icon} size={14} color={c[m.fg]} />
      <AppText variant="caption" style={{ color: c[m.fg], fontWeight: '800' }}>
        {m.label}
      </AppText>
    </View>
  );
}

/**
 * The plant's photo, or its illustration standing on a little hill under a bit of sky.
 * `round` makes an avatar.
 */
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
    <View
      style={{
        width: size,
        aspectRatio: 1,
        borderRadius: corner,
        overflow: 'hidden',
        backgroundColor: c.skyBottom,
        backgroundImage: `linear-gradient(180deg, ${c.skyTop}, ${c.skyBottom})`,
      }}>
      {/* the hill: a wide circle peeking up from the bottom */}
      <View
        style={{ position: 'absolute', left: '-30%', right: '-30%', top: '68%', aspectRatio: 1, borderRadius: 9999, backgroundColor: c.hillFront }}
      />
      <Image
        source={ILLUSTRATIONS[plant.speciesKey] ?? GENERIC}
        contentFit="contain"
        accessibilityIgnoresInvertColors
        style={{ position: 'absolute', left: '8%', right: '8%', top: '6%', bottom: '8%' }}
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
      style={[
        {
          flex: 1,
          padding: space.sm + 2,
          gap: space.sm,
          borderRadius: radius.card,
          backgroundColor: c.surface,
          borderWidth: 2,
          borderColor: c.border,
          borderBottomWidth: 2 + LIP,
          borderBottomColor: c.surfaceLip,
        },
        softShadow(),
      ]}>
      <PlantImage plant={plant} size="100%" />
      <View style={{ gap: 2, paddingHorizontal: 2 }}>
        <AppText variant="headline" numberOfLines={1}>
          {plant.nickname}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {species}
        </AppText>
      </View>
      <StatusPill status={plant.status} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 2 }}>
        <Ionicons name="water" size={13} color={c.brandText} />
        <AppText variant="caption" color="textSecondary" style={{ flex: 1 }}>
          {nextTask}
        </AppText>
      </View>
    </Bouncy>
  );
}

const TASK_ICON: Record<CareTask['kind'], keyof typeof Ionicons.glyphMap> = {
  water: 'water',
  plan_step: 'clipboard',
  feed: 'nutrition',
  rotate: 'sync',
};

/** One task. Ticking it pops the check and sends up a little burst of leaves. */
export function TaskRow({ task, plantName, onToggle }: { task: CareTask; plantName: string; onToggle?: () => void }) {
  const c = useColors();
  const still = useReducedMotion();
  const done = task.doneAt !== null;
  const [burst, fire] = useBurstTrigger();
  const pop = useSharedValue(1);
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));

  const press = () => {
    if (!onToggle) return;
    if (!done) {
      fire();
      if (!still) pop.set(withSequence(withTiming(1.35, { duration: 120 }), withSpring(1, springs.pop)));
    }
    onToggle();
  };

  return (
    <Bouncy
      onPress={press}
      disabled={!onToggle}
      scaleTo={0.97}
      accessibilityRole="checkbox"
      accessibilityLabel={`${task.title}, ${plantName}`}
      accessibilityState={{ checked: done, disabled: !onToggle }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        minHeight: 52,
        paddingHorizontal: space.sm,
        borderRadius: radius.small,
        backgroundColor: done ? c.brandSoft : 'transparent',
      }}>
      <View>
        <Animated.View
          style={[
            {
              width: 32,
              height: 32,
              borderRadius: 16,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: done ? c.brand : c.surface,
              borderWidth: 2.5,
              borderColor: done ? c.brand : c.textSecondary,
            },
            checkStyle,
          ]}>
          {done ? <Ionicons name="checkmark" size={20} color={c.onBrand} /> : null}
        </Animated.View>
        <LeafBurst trigger={burst} size={32} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText style={[{ fontWeight: '700' }, done ? { textDecorationLine: 'line-through', color: c.textSecondary } : undefined]}>
          {task.title}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {plantName}
        </AppText>
      </View>
      <Ionicons name={TASK_ICON[task.kind]} size={18} color={done ? c.brandText : c.textSecondary} />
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
