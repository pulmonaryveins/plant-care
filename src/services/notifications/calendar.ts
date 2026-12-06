import { Platform } from 'react-native';

/**
 * Web can't schedule local notifications without a push server, so it offers a repeating
 * Calendar event instead (static .ics files in public/reminders, one per DIGEST_TIMES entry).
 */
export const usesCalendarReminder = Platform.OS === 'web';

export function openCalendarReminder(time: string) {
  window.location.assign(`/reminders/${time.replace(':', '')}.ics`);
}
