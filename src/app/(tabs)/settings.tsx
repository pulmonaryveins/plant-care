import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { AppText, Card, Chip, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { getSettings } from '@/db/repo';
import { useDbQuery } from '@/db/useDbQuery';
import { formatDay } from '@/services/scheduling/dates';
import { space, useColors } from '@/theme';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const CADENCES = [
  { key: 'weekly', label: 'Weekly' },
  { key: 'every3days', label: 'Every 3 days' },
  { key: 'daily', label: 'Daily' },
] as const;

// ponytail: read-only shell. Phase 2 makes these editable and reschedules tasks/notifications; Phase 6 adds backup.
export default function SettingsScreen() {
  const c = useColors();
  const s = useDbQuery('settings', getSettings);
  if (!s) return <Screen title="Settings">{null}</Screen>;

  return (
    <Screen title="Settings">
      <Card>
        <SectionTitle>Care days</SectionTitle>
        <AppText color="textSecondary">Watering is moved to these days when it is safe for the plant.</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {WEEKDAYS.map((d, i) => (
            <Chip key={d} label={d} accessibilityLabel={WEEKDAY_NAMES[i]} selected={s.careDays.includes(i)} />
          ))}
        </View>
      </Card>

      <Card>
        <SectionTitle>Photo check-ins</SectionTitle>
        <AppText color="textSecondary">For healthy plants. Plants that need attention are checked more often.</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {CADENCES.map((o) => (
            <Chip key={o.key} label={o.label} selected={s.checkInCadence === o.key} />
          ))}
        </View>
      </Card>

      <Card>
        <SectionTitle>Daily reminder</SectionTitle>
        <AppText color="textSecondary">One notification at {s.digestTime}, only on days with tasks.</AppText>
      </Card>

      <Card>
        <SectionTitle>Vacation mode</SectionTitle>
        <AppText color="textSecondary">
          {s.vacationUntil ? `On until ${formatDay(s.vacationUntil)}.` : 'Off. Pause reminders while you are away.'}
        </AppText>
      </Card>

      <Card tone="brand">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Ionicons name="lock-closed-outline" size={18} color={c.brandText} />
          <AppText variant="headline" color="brandText">
            Stored only on this iPhone
          </AppText>
        </View>
        <AppText color="brandText">
          No account, no cloud. Your plants, photos and chats never leave this device.
        </AppText>
      </Card>

      <Card>
        <SectionTitle>Backup</SectionTitle>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <PrimaryButton label="Export" variant="secondary" />
          <PrimaryButton label="Import" variant="secondary" />
        </View>
      </Card>

      <View style={{ flexDirection: 'row' }}>
        <PrimaryButton label="Start over" variant="secondary" />
      </View>
    </Screen>
  );
}
