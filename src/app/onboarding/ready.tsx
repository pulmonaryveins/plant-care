import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { PlantImage } from '@/components/plant';
import { AppText, Card, IconBubble, PrimaryButton, Screen } from '@/components/ui';
import { getPlant } from '@/db/repo';
import { useDbQuery } from '@/db/useDbQuery';
import { usesCalendarReminder } from '@/services/notifications/calendar';
import { formatDay, relativeDayLabel, toDayKey } from '@/services/scheduling/dates';
import { saveSetting, useAppStore } from '@/store/app';
import { glow, space, useColors } from '@/theme';

export default function Ready() {
  const db = useSQLiteContext();
  const c = useColors();
  const plantId = Number(useLocalSearchParams<{ plantId?: string }>().plantId);
  const plant = useDbQuery(`ready:${plantId}`, (d) => (plantId ? getPlant(d, plantId) : Promise.resolve(null)));
  const settings = useAppStore((s) => s.settings);
  const today = toDayKey(new Date());

  const finish = async () => {
    await saveSetting(db, 'onboardingDone', true); // onboarding layout then redirects to Today
  };

  const rows = [
    plant && {
      icon: 'water-outline',
      text: `Water every ${plant.waterIntervalDays} days. First time ${relativeDayLabel(plant.nextWaterDate, today).toLowerCase()} (${formatDay(plant.nextWaterDate)}).`,
    },
    {
      icon: 'notifications-outline',
      text: usesCalendarReminder
        ? `Daily reminder: add it to your Calendar from Settings if you skipped it.`
        : settings.notificationsAllowed
          ? `One reminder at ${settings.digestTime} on days with tasks.`
          : 'Reminders are off. Turn them on any time in Settings.',
    },
    plant && { icon: 'camera-outline', text: 'First photo check-in: today. It takes two photos.' },
  ].filter(Boolean) as { icon: 'water-outline' | 'notifications-outline' | 'camera-outline'; text: string }[];

  return (
    <Screen title={plant ? 'Care plan ready' : 'You are all set'}>
      {plant ? (
        <Card tone="brand" style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <View style={[{ borderRadius: 40, borderWidth: 3, borderColor: c.brand }, glow(c)]}>
            <PlantImage plant={plant} size={72} round />
          </View>
          <AppText variant="title" style={{ flex: 1 }} numberOfLines={2}>
            {plant.nickname}
          </AppText>
        </Card>
      ) : (
        <AppText color="textSecondary">Add your first plant any time from the Garden tab.</AppText>
      )}
      <Card style={{ gap: space.md }}>
        {rows.map((r) => (
          <View key={r.icon} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
            <IconBubble icon={r.icon} tone={r.icon === 'camera-outline' ? 'ai' : 'brand'} />
            <AppText style={{ flex: 1 }}>{r.text}</AppText>
          </View>
        ))}
      </Card>
      <View style={{ flexDirection: 'row' }}>
        <PrimaryButton label="Go to Today" onPress={finish} />
      </View>
    </Screen>
  );
}
