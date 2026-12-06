import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { AppText, Card, Chip, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { DIGEST_TIMES } from '@/config/app';
import { getSettings } from '@/db/repo';
import { wipeAllData } from '@/db/reset';
import type { CheckInCadence } from '@/db/types';
import { exportBackup, pickBackup, restoreBackup } from '@/services/backup/backup';
import { onVacation } from '@/services/care/overview';
import { resnapWaterDates } from '@/services/care/tasks';
import { requestNotificationPermission } from '@/services/notifications/schedule';
import { addDays, formatDay, toDayKey } from '@/services/scheduling/dates';
import { afterChange, saveSetting, useAppStore } from '@/store/app';
import { space, useColors } from '@/theme';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const CADENCES: { key: CheckInCadence; label: string }[] = [
  { key: 'weekly', label: 'Weekly' },
  { key: 'every3days', label: 'Every 3 days' },
  { key: 'daily', label: 'Daily' },
];
const VACATIONS = [
  { days: 3, label: '3 days' },
  { days: 7, label: '1 week' },
  { days: 14, label: '2 weeks' },
];

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const c = useColors();
  const s = useAppStore((st) => st.settings);
  const [busy, setBusy] = useState(false);
  const today = toDayKey(new Date());
  const vacation = onVacation(s, today);

  const toggleDay = async (day: number) => {
    const next = s.careDays.includes(day) ? s.careDays.filter((d) => d !== day) : [...s.careDays, day].sort();
    if (next.length === 0) return; // at least one care day
    await resnapWaterDates(db, next, today);
    await saveSetting(db, 'careDays', next);
  };

  const toggleReminders = async () => {
    await saveSetting(db, 'notificationsAllowed', s.notificationsAllowed ? false : await requestNotificationPermission());
  };

  const run = async (job: () => Promise<void>, failMessage: string) => {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      Alert.alert(failMessage, e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const importBackup = () =>
    run(async () => {
      const backup = await pickBackup(db);
      if (!backup) return;
      const plants = backup.tables.plants.length;
      await new Promise<void>((resolve) =>
        Alert.alert('Replace everything?', `The backup has ${plants} ${plants === 1 ? 'plant' : 'plants'}. Everything on this iPhone will be replaced.`, [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve() },
          {
            text: 'Replace',
            style: 'destructive',
            onPress: async () => {
              await restoreBackup(db, backup);
              useAppStore.getState().setSettings(await getSettings(db));
              await afterChange(db);
              resolve();
            },
          },
        ]),
      );
    }, 'Could not import');

  const startOver = () =>
    Alert.alert('Start over?', 'This deletes all plants, photos and history from this iPhone. It cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete everything',
        style: 'destructive',
        onPress: async () => {
          await wipeAllData(db);
          useAppStore.getState().setSettings(await getSettings(db));
          await afterChange(db);
        },
      },
    ]);

  return (
    <Screen title="Settings">
      <Card>
        <SectionTitle>Care days</SectionTitle>
        <AppText color="textSecondary">Watering moves to these days when it is safe for the plant.</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {WEEKDAYS.map((d, i) => (
            <Chip key={d} label={d} accessibilityLabel={WEEKDAY_NAMES[i]} selected={s.careDays.includes(i)} onPress={() => toggleDay(i)} />
          ))}
        </View>
      </Card>

      <Card>
        <SectionTitle>Photo check-ins</SectionTitle>
        <AppText color="textSecondary">For healthy plants. Plants that need attention are checked more often.</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {CADENCES.map((o) => (
            <Chip key={o.key} label={o.label} selected={s.checkInCadence === o.key} onPress={() => saveSetting(db, 'checkInCadence', o.key)} />
          ))}
        </View>
      </Card>

      <Card>
        <SectionTitle>Daily reminder</SectionTitle>
        <AppText color="textSecondary">
          {s.notificationsAllowed ? 'One notification, only on days with tasks.' : 'Reminders are off.'}
        </AppText>
        {s.notificationsAllowed ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {DIGEST_TIMES.map((t) => (
              <Chip key={t} label={t} accessibilityLabel={`Remind me at ${t}`} selected={s.digestTime === t} onPress={() => saveSetting(db, 'digestTime', t)} />
            ))}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton
            label={s.notificationsAllowed ? 'Turn off reminders' : 'Turn on reminders'}
            variant={s.notificationsAllowed ? 'secondary' : 'brand'}
            onPress={toggleReminders}
          />
        </View>
      </Card>

      <Card>
        <SectionTitle>Vacation mode</SectionTitle>
        <AppText color="textSecondary">
          {vacation ? `On until ${formatDay(s.vacationUntil!)}. No reminders until then.` : 'Away for a while? Pause reminders.'}
        </AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {vacation ? (
            <Chip label="Turn off" onPress={() => saveSetting(db, 'vacationUntil', null)} />
          ) : (
            VACATIONS.map((v) => (
              <Chip
                key={v.days}
                label={v.label}
                accessibilityLabel={`Pause reminders for ${v.label}`}
                onPress={() => saveSetting(db, 'vacationUntil', addDays(today, v.days - 1))}
              />
            ))
          )}
        </View>
      </Card>

      <Card tone="brand">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Ionicons name="lock-closed-outline" size={18} color={c.brandText} />
          <AppText variant="headline" color="brandText">
            Stored only on this iPhone
          </AppText>
        </View>
        <AppText color="brandText">No account, no cloud. Your plants and photos never leave this device unless you export a backup.</AppText>
      </Card>

      <Card>
        <SectionTitle>Backup</SectionTitle>
        <AppText color="textSecondary">Save a backup file to Files or iCloud Drive yourself, and restore it on a new iPhone.</AppText>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <PrimaryButton label="Export" variant="secondary" disabled={busy} onPress={() => run(() => exportBackup(db), 'Could not export')} />
          <PrimaryButton label="Import" variant="secondary" disabled={busy} onPress={importBackup} />
        </View>
      </Card>

      <View style={{ flexDirection: 'row' }}>
        <PrimaryButton label="Start over" variant="secondary" onPress={startOver} accessibilityHint="Deletes all data after asking" />
      </View>
    </Screen>
  );
}
