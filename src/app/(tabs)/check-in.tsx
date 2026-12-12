import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { View } from 'react-native';

import { PlantImage, StatusPill } from '@/components/plant';
import { Bouncy } from '@/components/motion';
import { AppText, Card, IconBubble, PrimaryButton, Screen } from '@/components/ui';
import { latestCheckInDays, listPlants } from '@/db/repo';
import { useDbQuery } from '@/db/useDbQuery';
import { checkInDueDate } from '@/services/care/overview';
import { daysBetween, relativeDayLabel, toDayKey } from '@/services/scheduling/dates';
import { useAppStore } from '@/store/app';
import { glass, glow, radius, space, useColors } from '@/theme';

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
        <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
          <IconBubble icon="scan-outline" size={72} />
          <AppText color="textSecondary" style={{ textAlign: 'center' }}>
            Add a plant first, then check on it here.
          </AppText>
          <View style={{ flexDirection: 'row', paddingTop: space.sm }}>
            <PrimaryButton label="Add a plant" icon="add" onPress={() => router.push('/add-plant')} />
          </View>
        </Card>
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
            style={[glass(c), { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.card }, isDue ? { borderColor: c.brand } : null]}>
            <PlantImage plant={plant} size={56} round />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <AppText variant="headline" numberOfLines={1}>
                {plant.nickname}
              </AppText>
              <StatusPill status={plant.status} />
              <AppText variant="caption" color={isDue ? 'brandText' : 'textSecondary'} style={{ fontWeight: isDue ? '600' : '400' }}>
                {when}
              </AppText>
            </View>
            <View
              style={[
                { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
                isDue ? [{ backgroundColor: c.brand }, glow(c)] : glass(c),
              ]}>
              <Ionicons name={isDue ? 'camera' : 'camera-outline'} size={22} color={isDue ? c.onBrand : c.textSecondary} />
            </View>
          </Bouncy>
        );
      })}
    </Screen>
  );
}
