import type { SQLiteDatabase } from 'expo-sqlite';
import * as Notifications from 'expo-notifications';

import { APP_NAME } from '@/config/app';
import { getSettings, latestCheckInDays, listPlants } from '@/db/repo';
import { planDigests } from './digest';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Replaces all scheduled reminders. Call after any change to tasks, plants or settings. */
export async function rescheduleDigests(db: SQLiteDatabase, now = new Date()): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const settings = await getSettings(db);
  if (!settings.notificationsAllowed || !(await Notifications.getPermissionsAsync()).granted) return;
  const steps = await db.getFirstAsync<{ n: number }>(
    "SELECT count(*) AS n FROM care_tasks WHERE kind = 'plan_step' AND done_at IS NULL",
  );
  const digests = planDigests(await listPlants(db), steps?.n ?? 0, await latestCheckInDays(db), settings, now);
  for (const d of digests) {
    await Notifications.scheduleNotificationAsync({
      content: { title: APP_NAME, body: d.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: d.at },
    });
  }
}
