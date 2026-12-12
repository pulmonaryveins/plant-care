import type { CheckInCadence, DayKey, Plant } from '@/db/types';
import { getCareProfile } from '@/services/care/careBook';
import { addDays, daysBetween, fromDayKey, nextCheckInDate, snapToCareDay, weekday } from '@/services/scheduling/dates';

export interface CalendarItem {
  plantId: number;
  kind: 'water' | 'check_in';
  /** Was due before today; shown on today. */
  overdue: boolean;
}

export type CareCalendar = Map<DayKey, CalendarItem[]>;

function add(cal: CareCalendar, day: DayKey, item: CalendarItem) {
  const list = cal.get(day);
  if (list) list.push(item);
  else cal.set(day, [item]);
}

/**
 * Upcoming care from today to `to` (inclusive), projected the same way the app schedules it:
 * watering repeats every interval and snaps to the chosen care days; check-ins follow the plant's status
 * (attention daily, watch every 2 days, healthy by the cadence setting). Anything overdue lands on today.
 * Assumes each task is done on the day it is due.
 */
export function projectCare(
  plants: Plant[],
  latestCheckIn: Map<number, DayKey>,
  opts: { careDays: number[]; cadence: CheckInCadence },
  today: DayKey,
  to: DayKey,
): CareCalendar {
  const cal: CareCalendar = new Map();
  for (const p of plants) {
    if (p.archived) continue;
    const category = getCareProfile(p.speciesKey).category;

    let day = p.nextWaterDate;
    if (daysBetween(today, day) < 0) {
      add(cal, today, { plantId: p.id, kind: 'water', overdue: true });
      day = today;
    } else if (daysBetween(day, to) >= 0) {
      add(cal, day, { plantId: p.id, kind: 'water', overdue: false });
    }
    // Interval ≥ 1 guards against a bad value looping forever.
    const interval = Math.max(1, p.waterIntervalDays);
    for (;;) {
      day = snapToCareDay(addDays(day, interval), opts.careDays, category, day);
      if (daysBetween(day, to) < 0) break;
      add(cal, day, { plantId: p.id, kind: 'water', overdue: false });
    }

    let check = nextCheckInDate(latestCheckIn.get(p.id) ?? null, p.status, opts.cadence, today);
    const overdue = daysBetween(today, check) < 0;
    if (overdue) check = today;
    let first = true;
    while (daysBetween(check, to) >= 0) {
      add(cal, check, { plantId: p.id, kind: 'check_in', overdue: first && overdue });
      first = false;
      check = nextCheckInDate(check, p.status, opts.cadence, check);
    }
  }
  return cal;
}

/** Days shown for the month containing `day`: whole weeks, Sunday first (35 or 42 cells). */
export function monthGrid(day: DayKey): DayKey[] {
  const first = `${day.slice(0, 7)}-01`;
  const start = addDays(first, -weekday(first));
  const d = fromDayKey(first);
  const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((weekday(first) + daysInMonth) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => addDays(start, i));
}

/** First day of the month `n` months from the one containing `day`. */
export function shiftMonth(day: DayKey, n: number): DayKey {
  const d = fromDayKey(`${day.slice(0, 7)}-01`);
  const m = new Date(d.getFullYear(), d.getMonth() + n, 1);
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-01`;
}

const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

/**
 * An .ics file with one event per care day at the reminder time (15 min, alert at start), so the phone's
 * Calendar shows the same schedule. Built on the phone; nothing is sent anywhere. UIDs are stable per day.
 */
export function buildIcs(cal: CareCalendar, plants: Plant[], time: string, stamp: string, appName: string): string {
  const names = new Map(plants.map((p) => [p.id, p.nickname]));
  const hhmm = time.replace(':', '');
  const end = (() => {
    const [h, m] = time.split(':').map(Number);
    const total = h * 60 + m + 15;
    return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}${String(total % 60).padStart(2, '0')}`;
  })();
  const dtstamp = stamp.replace(/[-:]/g, '').slice(0, 15);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${appName}//Care schedule//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsText(appName)}`];
  for (const day of [...cal.keys()].sort()) {
    const items = cal.get(day)!;
    const water = items.filter((i) => i.kind === 'water').map((i) => names.get(i.plantId) ?? 'a plant');
    const check = items.filter((i) => i.kind === 'check_in').map((i) => names.get(i.plantId) ?? 'a plant');
    const parts = [water.length ? `water ${water.length}` : '', check.length ? `check ${check.length}` : ''].filter(Boolean);
    const body = [water.length ? `Water: ${water.join(', ')}` : '', check.length ? `Photo check-in: ${check.join(', ')}` : '', 'Feel the soil first; water only if the top is dry.']
      .filter(Boolean)
      .join('\n');
    const date = day.replace(/-/g, '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:care-${date}@plantcare`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${date}T${hhmm}00`,
      `DTEND:${date}T${end}00`,
      `SUMMARY:${icsText(`Plant care: ${parts.join(', ')}`)}`,
      `DESCRIPTION:${icsText(body)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Plant care',
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
