import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageStyle } from 'expo-image';
import { Pressable, View } from 'react-native';

import type { CareTask, Plant, PlantStatus } from '@/db/types';
import { getCareProfile } from '@/services/care/careBook';
import { usePhotoUri } from '@/services/photos/usePhotoUri';
import { radius, space, useColors, type Colors } from '@/theme';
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
        paddingHorizontal: space.sm,
        paddingVertical: 3,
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

export function PlantImage({ plant, size, round = false }: { plant: Pick<Plant, 'photoFile' | 'speciesKey'>; size: number | '100%'; round?: boolean }) {
  const c = useColors();
  const photo = usePhotoUri(plant.photoFile);
  return (
    <Image
      source={photo ? { uri: photo } : (ILLUSTRATIONS[plant.speciesKey] ?? GENERIC)}
      contentFit={photo ? 'cover' : 'contain'}
      accessibilityIgnoresInvertColors
      style={{
        width: size,
        aspectRatio: 1,
        borderRadius: round ? radius.pill : radius.small,
        backgroundColor: c.brandSoft,
      }}
    />
  );
}

export function PlantCard({ plant, nextTask, onPress }: { plant: Plant; nextTask: string; onPress: () => void }) {
  const c = useColors();
  const species = getCareProfile(plant.speciesKey).commonName;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${plant.nickname}, ${species}, ${STATUS_META[plant.status].label}. ${nextTask}`}
      accessibilityHint="Opens plant details"
      style={({ pressed }) => ({
        flex: 1,
        padding: space.md,
        gap: space.sm,
        borderRadius: radius.card,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.border,
        opacity: pressed ? 0.8 : 1,
      })}>
      <PlantImage plant={plant} size="100%" />
      <View style={{ gap: 2 }}>
        <AppText variant="headline" numberOfLines={1}>
          {plant.nickname}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {species}
        </AppText>
      </View>
      <StatusPill status={plant.status} />
      <AppText variant="caption" color="textSecondary">
        {nextTask}
      </AppText>
    </Pressable>
  );
}

export function TaskRow({ task, plantName, onToggle }: { task: CareTask; plantName: string; onToggle?: () => void }) {
  const c = useColors();
  const done = task.doneAt !== null;
  return (
    <Pressable
      onPress={onToggle}
      disabled={!onToggle}
      accessibilityRole="checkbox"
      accessibilityLabel={`${task.title}, ${plantName}`}
      accessibilityState={{ checked: done, disabled: !onToggle }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 }}>
      <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={28} color={done ? c.brand : c.textSecondary} />
      <View style={{ flex: 1 }}>
        <AppText style={done ? { textDecorationLine: 'line-through', color: c.textSecondary } : undefined}>
          {task.title}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {plantName}
        </AppText>
      </View>
    </Pressable>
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
