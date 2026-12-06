import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { View } from 'react-native';

import { PlantImage, StatusPill } from '@/components/plant';
import { Bouncy } from '@/components/motion';
import { AppText, PrimaryButton, Screen } from '@/components/ui';
import { latestCheckInDays, listPlants } from '@/db/repo';
import { useDbQuery } from '@/db/useDbQuery';
import { checkInDueDate } from '@/services/care/overview';
import { daysBetween, relativeDayLabel, toDayKey } from '@/services/scheduling/dates';
import { useAppStore } from '@/store/app';
import { LIP, radius, softShadow, space, useColors } from '@/theme';

export default function CheckInPicker() {
  const c = useColors();
  const cadence = useAppStore((s) => s.settings.checkInCadence);
  const today = toDayKey(new Date());
  const data = useDbQuery('check-in-picker', async (db) => ({ plants: await listPlants(db), latest: await latestCheckInDays(db) }));
  if (!data) return <Screen title="Check-in">{null}</Screen>;

  // Due plants first, then by next due date.
  const rows = data.plants
    .map((p) => ({ plant: p, due: checkInDueDate(p, data.latest, cadence, today) }))
    .sort((a, b) => a.due.localeCompare(b.due));

  return (
    <Screen title="Check-in" subtitle="Pick a plant. Two photos, a few seconds.">
      {rows.length === 0 ? (
        <>
          <AppText color="textSecondary">Add a plant first, then check on it here.</AppText>
          <View style={{ flexDirection: 'row' }}>
            <PrimaryButton label="Add a plant" icon="add" onPress={() => router.push('/add-plant')} />
          </View>
        </>
      ) : null}
      {rows.map(({ plant, due }) => {
        const isDue = daysBetween(due, today) >= 0;
        const when = isDue ? 'Due now' : `Next: ${relativeDayLabel(due, today).toLowerCase()}`;
        return (
          <Bouncy
            key={plant.id}
            scaleTo={0.97}
            onPress={() => router.push({ pathname: '/check-in/[plantId]', params: { plantId: String(plant.id) } })}
            accessibilityRole="button"
            accessibilityLabel={`${plant.nickname}. ${when}`}
            accessibilityHint="Starts a photo check-in"
            style={[
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                padding: space.md,
                borderRadius: radius.card,
                backgroundColor: c.surface,
                borderWidth: 2,
                borderColor: isDue ? c.ai : c.border,
                borderBottomWidth: 2 + LIP,
                borderBottomColor: isDue ? c.aiLip : c.surfaceLip,
              },
              softShadow(),
            ]}>
            <PlantImage plant={plant} size={56} round />
            <View style={{ flex: 1, gap: 4 }}>
              <AppText variant="headline">{plant.nickname}</AppText>
              <StatusPill status={plant.status} />
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <AppText variant="caption" color={isDue ? 'aiText' : 'textSecondary'} style={{ fontWeight: isDue ? '600' : '400' }}>
                {when}
              </AppText>
              <Ionicons name={isDue ? 'camera' : 'camera-outline'} size={22} color={isDue ? c.ai : c.textSecondary} />
            </View>
          </Bouncy>
        );
      })}
    </Screen>
  );
}
