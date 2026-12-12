import { Platform } from 'react-native';

/**
 * Web can't schedule local notifications without a push server, so it offers a repeating
 * Calendar event instead (static .ics files in public/reminders, one per DIGEST_TIMES entry).
 */
export const usesCalendarReminder = Platform.OS === 'web';

export function openCalendarReminder(time: string) {
  window.location.assign(`/reminders/${time.replace(':', '')}.ics`);
}

/** Web: hands an .ics file to the browser. iPhone Safari then offers to add the events to Calendar. */
export function downloadIcs(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
