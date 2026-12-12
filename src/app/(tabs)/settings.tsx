import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { View } from 'react-native';

import { confirmAsync, showMessage } from '@/components/dialogs';
import { AppText, Card, Chip, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { DIGEST_TIMES } from '@/config/app';
import { getSettings } from '@/db/repo';
import { wipeAllData } from '@/db/reset';
import type { CheckInCadence } from '@/db/types';
import { exportBackup, pickBackup, restoreBackup } from '@/services/backup/backup';
import { onVacation } from '@/services/care/overview';
import { resnapWaterDates } from '@/services/care/tasks';
import { onlineAvailable } from '@/services/ai/plantnet';
import { smartChatAvailable } from '@/services/assistant/smartChat';
import { openCalendarReminder, usesCalendarReminder } from '@/services/notifications/calendar';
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
      showMessage(failMessage, e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const importBackup = () =>
    run(async () => {
      const backup = await pickBackup(db);
      if (!backup) return;
      const plants = backup.tables.plants.length;
      const ok = await confirmAsync(
        'Replace everything?',
        `The backup has ${plants} ${plants === 1 ? 'plant' : 'plants'}. Everything on this phone will be replaced.`,
        'Replace',
      );
      if (!ok) return;
      await restoreBackup(db, backup);
      useAppStore.getState().setSettings(await getSettings(db));
      await afterChange(db);
    }, 'Could not import');

  const startOver = async () => {
    const ok = await confirmAsync(
      'Start over?',
      'This deletes all plants, photos and history from this phone. It cannot be undone.',
      'Delete everything',
    );
    if (!ok) return;
    await wipeAllData(db);
    useAppStore.getState().setSettings(await getSettings(db));
    await afterChange(db);
  };

  return (
    <Screen title="Settings">
      <Card>
        <SectionTitle>Care days</SectionTitle>
        <AppText color="textSecondary">Watering moves to these days when it is safe for the plant.</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {WEEKDAYS.map((d, i) => (
            <Chip
              key={d}
              label={d}
              accessibilityLabel={WEEKDAY_NAMES[i]}
              selected={s.careDays.includes(i)}
              onPress={() => toggleDay(i)}
            />
          ))}
        </View>
      </Card>

      <Card>
        <SectionTitle>Photo check-ins</SectionTitle>
        <AppText color="textSecondary">For healthy plants. Plants that need attention are checked more often.</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {CADENCES.map((o) => (
            <Chip
              key={o.key}
              label={o.label}
              selected={s.checkInCadence === o.key}
              onPress={() => saveSetting(db, 'checkInCadence', o.key)}
            />
          ))}
        </View>
      </Card>

      <Card>
        <SectionTitle>Daily reminder</SectionTitle>
        {usesCalendarReminder ? (
          <>
            <AppText color="textSecondary">
              Pick a time, then add a daily &quot;Check your plants&quot; reminder to your Calendar. To change it later, delete
              the old one in Calendar first.
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {DIGEST_TIMES.map((t) => (
                <Chip
                  key={t}
                  label={t}
                  accessibilityLabel={`Remind me at ${t}`}
                  selected={s.digestTime === t}
                  onPress={() => saveSetting(db, 'digestTime', t)}
                />
              ))}
            </View>
            <View style={{ flexDirection: 'row' }}>
              <PrimaryButton label="Add to Calendar" icon="calendar" onPress={() => openCalendarReminder(s.digestTime)} />
            </View>
          </>
        ) : (
          <>
            <AppText color="textSecondary">
              {s.notificationsAllowed ? 'One notification, only on days with tasks.' : 'Reminders are off.'}
            </AppText>
            {s.notificationsAllowed ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {DIGEST_TIMES.map((t) => (
                  <Chip
                    key={t}
                    label={t}
                    accessibilityLabel={`Remind me at ${t}`}
                    selected={s.digestTime === t}
                    onPress={() => saveSetting(db, 'digestTime', t)}
                  />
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
          </>
        )}
      </Card>

      <Card>
        <SectionTitle>Vacation mode</SectionTitle>
        <AppText color="textSecondary">
          {vacation
            ? `On until ${formatDay(s.vacationUntil!)}.${usesCalendarReminder ? '' : ' No reminders until then.'}`
            : usesCalendarReminder
              ? 'Away for a while? Tasks wait for you instead of piling up as overdue.'
              : 'Away for a while? Pause reminders.'}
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

      <Card>
        <SectionTitle>Appearance</SectionTitle>
        <AppText color="textSecondary">Light, dark, or match your phone.</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {(['system', 'light', 'dark'] as const).map((a) => (
            <Chip
              key={a}
              label={a === 'system' ? 'System' : a === 'light' ? 'Light' : 'Dark'}
              icon={a === 'system' ? 'phone-portrait-outline' : a === 'light' ? 'sunny-outline' : 'moon-outline'}
              selected={s.appearance === a}
              accessibilityLabel={`Appearance: ${a === 'system' ? 'match the phone' : a}`}
              onPress={() => saveSetting(db, 'appearance', a)}
            />
          ))}
        </View>
      </Card>

      {onlineAvailable ? (
        <Card>
          <SectionTitle>Plant recognition</SectionTitle>
          <AppText color="textSecondary">
            {s.onlineRecognition
              ? 'Pl@ntNet, a plant-specialist AI, identifies new plants. Their photo is sent to Pl@ntNet for that (not stored by them). Without internet the on-phone recognition is used.'
              : 'On-phone recognition: private, works offline, but less accurate. Pl@ntNet is much more accurate and sends the photo of a new plant to Pl@ntNet to identify it.'}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <Chip label="On this phone" selected={!s.onlineRecognition} onPress={() => saveSetting(db, 'onlineRecognition', false)} />
            <Chip label="Pl@ntNet (online)" selected={s.onlineRecognition} onPress={() => saveSetting(db, 'onlineRecognition', true)} />
          </View>
        </Card>
      ) : null}

      {smartChatAvailable ? (
        <Card>
          <SectionTitle>Chat assistant</SectionTitle>
          <AppText color="textSecondary">
            {s.smartChat
              ? 'Google Gemini answers open questions using your plants and the care guide. Questions and plant info are sent to Google, which may use them to improve its products. Pet-safety answers always come from the checked care guide.'
              : 'Built-in answers: private and offline, but only for common plant-care topics. Google Gemini (free) understands any plant question; your questions and plant info are then sent to Google.'}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <Chip label="Built-in" selected={!s.smartChat} onPress={() => saveSetting(db, 'smartChat', false)} />
            <Chip label="Google Gemini (online)" selected={s.smartChat} onPress={() => saveSetting(db, 'smartChat', true)} />
          </View>
        </Card>
      ) : null}

      <Card tone="brand">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Ionicons name="lock-closed" size={18} color={c.brandText} />
          <AppText variant="headline" color="brandText">
            Stored only on this phone
          </AppText>
        </View>
        <AppText color="brandText">
          No account, no cloud. Your plants, schedules, chats and photos stay on this device unless you export a backup.
          {s.onlineRecognition ? ' With Pl@ntNet on, only the photo of a new plant is sent to identify it.' : ''}
        </AppText>
      </Card>

      <Card>
        <SectionTitle>About the advice</SectionTitle>
        <AppText color="textSecondary">
          Care tips are general guidance from common plant-care sources; pet safety is checked against the ASPCA list. Recognition and
          check-ins are best guesses, not an expert diagnosis. When in doubt, feel the soil before watering, and ask a garden centre if a
          plant keeps getting worse.
        </AppText>
      </Card>

      <Card>
        <SectionTitle>Backup</SectionTitle>
        <AppText color="textSecondary">Save a backup file to Files or iCloud Drive, and restore it on a new phone.</AppText>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <PrimaryButton
            label="Export"
            variant="secondary"
            disabled={busy}
            onPress={() => run(() => exportBackup(db), 'Could not export')}
          />
          <PrimaryButton label="Import" variant="secondary" disabled={busy} onPress={importBackup} />
        </View>
      </Card>

      <View style={{ flexDirection: 'row' }}>
        <PrimaryButton
          label="Start over"
          icon="refresh"
          variant="secondary"
          onPress={startOver}
          accessibilityHint="Deletes all data after asking"
        />
      </View>
    </Screen>
  );
}
