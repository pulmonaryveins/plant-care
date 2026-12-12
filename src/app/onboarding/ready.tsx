import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { Float, MiniChip, OnboardingProgress } from '@/components/onboarding';
import { PlantImage } from '@/components/plant';
import { AppText, Card, IconBubble, PrimaryButton, Screen } from '@/components/ui';
import { getPlant } from '@/db/repo';
import { useDbQuery } from '@/db/useDbQuery';
import { usesCalendarReminder } from '@/services/notifications/calendar';
import { formatDay, relativeDayLabel, toDayKey } from '@/services/scheduling/dates';
import { saveSetting, useAppStore } from '@/store/app';
import { space, useColors } from '@/theme';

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
    <Screen
      title={plant ? 'Care plan ready' : 'You are all set'}
      subtitle={plant ? 'Here is what happens next.' : undefined}>
      <OnboardingProgress step={4} />
      {plant ? (
        <View style={{ alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
          <View style={{ width: 200, height: 160, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ borderRadius: 999, borderWidth: 4, borderColor: c.brand, padding: 4 }}>
              <PlantImage plant={plant} size={120} round />
            </View>
            <View style={{ position: 'absolute', right: 28, bottom: 14 }}>
              <IconBubble icon="checkmark" tone="solid" size={40} />
            </View>
            <Float style={{ position: 'absolute', left: -24, top: 6 }}>
              <MiniChip icon="water" text={`Every ${plant.waterIntervalDays} days`} fg={c.waterText} bg={c.waterSoft} />
            </Float>
            <Float delay={800} style={{ position: 'absolute', right: -28, top: 30 }}>
              <MiniChip icon="heart" text="Healthy" fg={c.brandText} bg={c.brandSoft} />
            </Float>
          </View>
          <AppText variant="title" style={{ textAlign: 'center' }} numberOfLines={2}>
            {plant.nickname}
          </AppText>
        </View>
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
